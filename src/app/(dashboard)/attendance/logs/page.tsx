'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { ColumnVisibilityMenu } from '@/components/ui/DataTable';
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from '@/components/ui/OdooSearchBar';
import { Select } from '@/components/ui/Select';
import {
  attendanceApi,
  type AttendanceResponse,
  type AttendanceStatus,
} from '@/services/attendance';
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const STATUS_OPTIONS: AttendanceStatus[] = [
  'present',
  'late',
  'absent',
  'half_day',
  'on_leave',
  'holiday',
];

const STATUS_BADGE: Record<AttendanceStatus, string> = {
  present:
    'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  late:
    'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  absent:
    'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  half_day:
    'bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  on_leave:
    'bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  holiday:
    'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-white/10 dark:text-slate-300 dark:border-white/10',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

const SORT_LABELS = {
  default: 'Default',
  date_desc: 'Date (Newest)',
  date_asc: 'Date (Oldest)',
  worked_desc: 'Worked (High–Low)',
} as const;

function formatTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(minutes: number): string {
  if (!minutes) return '0m';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

type ModalMode = 'quick' | 'manual';

export default function AttendanceLogsPage() {
  const [attendances, setAttendances] = useState<AttendanceResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Odoo Search
  const [search, setSearch] = useState('');
  const [statusFilters, setStatusFilters] = useState<AttendanceStatus[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'employee' | 'code' | 'date' | 'note'; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<'none' | 'status' | 'date' | 'schedule'>('none');
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);

  // Toolbar controls
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState<keyof typeof SORT_LABELS>('date_desc');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [visibleCols, setVisibleCols] = useState<string[]>([
    'employee',
    'date',
    'schedule',
    'check_in',
    'check_out',
    'worked',
    'status',
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

  // Add Attendance Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ModalMode>('quick');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [note, setNote] = useState('');
  const [acting, setActing] = useState<'in' | 'out' | 'manual' | null>(null);

  // Manual Entry fields
  const [manualDate, setManualDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [manualCheckIn, setManualCheckIn] = useState('08:00');
  const [manualCheckOut, setManualCheckOut] = useState('17:00');
  const [manualStatus, setManualStatus] = useState<AttendanceStatus>('present');

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setActionsOpen(false);
      }
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchAttendanceData = useCallback(async () => {
    const [attRes, empRes] = await Promise.all([
      attendanceApi.list({
        limit: 200,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);

    return {
      attendances: attRes.data ?? [],
      employees: empRes.data ?? [],
    };
  }, [dateFrom, dateTo]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const data = await fetchAttendanceData();
      setAttendances(data.attendances);
      setEmployees(data.employees);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load attendance logs.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchAttendanceData]);

  useEffect(() => {
    let active = true;
    fetchAttendanceData()
      .then((data) => {
        if (!active) return;
        setAttendances(data.attendances);
        setEmployees(data.employees);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load attendance logs.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAttendanceData]);

  const employeeMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees]
  );

  const filteredAttendances = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = attendances.filter((item) => {
      if (statusFilters.length > 0 && !statusFilters.includes(item.status)) {
        return false;
      }
      const emp = employeeMap.get(item.employee_id);
      const empName = emp ? `${emp.first_name} ${emp.last_name}`.toLowerCase() : '';
      const empCode = emp?.employee_code.toLowerCase() ?? '';
      const itemNote = (item.check_in_note ?? '').toLowerCase();

      for (const tok of searchTokens) {
        const tv = tok.value.toLowerCase();
        if (tok.field === 'employee' && !empName.includes(tv)) return false;
        if (tok.field === 'code' && !empCode.includes(tv)) return false;
        if (tok.field === 'date' && !item.attendance_date.includes(tv)) return false;
        if (tok.field === 'note' && !itemNote.includes(tv)) return false;
        if (
          tok.field === 'all' &&
          !(
            empName.includes(tv) ||
            empCode.includes(tv) ||
            item.attendance_date.includes(tv) ||
            itemNote.includes(tv)
          )
        ) {
          return false;
        }
      }

      if (q) {
        const matchQ =
          empName.includes(q) ||
          empCode.includes(q) ||
          item.attendance_date.includes(q) ||
          itemNote.includes(q);
        if (!matchQ) return false;
      }
      return true;
    });

    if (sortBy === 'default') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'date_desc') return b.attendance_date.localeCompare(a.attendance_date);
      if (sortBy === 'date_asc') return a.attendance_date.localeCompare(b.attendance_date);
      return (b.worked_minutes ?? 0) - (a.worked_minutes ?? 0);
    });
  }, [attendances, search, statusFilters, searchTokens, employeeMap, sortBy]);

  const groupedAttendances = useMemo(() => {
    if (groupBy === 'none') {
      return [{ key: 'all', label: '', items: filteredAttendances }];
    }
    const groups = new Map<string, { label: string; items: AttendanceResponse[] }>();
    for (const item of filteredAttendances) {
      let key = 'other';
      let label = 'Other';
      if (groupBy === 'status') {
        key = item.status;
        label = item.status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      } else if (groupBy === 'date') {
        key = item.attendance_date;
        label = item.attendance_date;
      } else if (groupBy === 'schedule') {
        key = item.work_schedule?.name || 'default';
        label = item.work_schedule?.name || 'Default Schedule';
      }
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(key, { label, items: [item] });
      }
    }
    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      label: val.label,
      items: val.items,
    }));
  }, [filteredAttendances, groupBy]);

  const stats = useMemo(() => {
    let present = 0;
    let late = 0;
    let workedMinutes = 0;
    for (const item of filteredAttendances) {
      if (item.status === 'present') present += 1;
      if (item.status === 'late') late += 1;
      workedMinutes += item.worked_minutes ?? 0;
    }
    return { present, late, workedMinutes };
  }, [filteredAttendances]);

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const st of statusFilters) {
      list.push({
        id: `status-${st}`,
        category: 'Status',
        label: st.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        group: 'filter',
        onRemove: () => setStatusFilters((prev) => prev.filter((x) => x !== st)),
      });
    }
    if (dateFrom) {
      list.push({
        id: 'date-from',
        category: 'From',
        label: dateFrom,
        group: 'filter',
        onRemove: () => setDateFrom(''),
      });
    }
    if (dateTo) {
      list.push({
        id: 'date-to',
        category: 'To',
        label: dateTo,
        group: 'filter',
        onRemove: () => setDateTo(''),
      });
    }
    for (const tok of searchTokens) {
      const fieldLabel =
        tok.field === 'all'
          ? 'Search'
          : tok.field.charAt(0).toUpperCase() + tok.field.slice(1);
      list.push({
        id: tok.id,
        category: fieldLabel,
        label: tok.value,
        group: 'search',
        onRemove: () =>
          setSearchTokens((prev) => prev.filter((x) => x.id !== tok.id)),
      });
    }
    if (groupBy !== 'none') {
      list.push({
        id: 'groupby',
        category: 'Group',
        label:
          groupBy === 'status'
            ? 'Status'
            : groupBy === 'date'
              ? 'Date'
              : 'Schedule',
        group: 'groupby',
        onRemove: () => {
          setGroupBy('none');
          setCollapsedGroups([]);
        },
      });
    }
    return list;
  }, [statusFilters, dateFrom, dateTo, searchTokens, groupBy]);

  const filterSections: SearchFilterSection[] = useMemo(
    () => [
      {
        title: 'Status',
        options: STATUS_OPTIONS.map((st) => ({
          id: st,
          label: st.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          active: statusFilters.includes(st),
          onToggle: () =>
            setStatusFilters((prev) =>
              prev.includes(st) ? prev.filter((x) => x !== st) : [...prev, st]
            ),
        })),
      },
    ],
    [statusFilters]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'employee' | 'code' | 'date' | 'note') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'employee', label: 'Employee Name', onSelect: () => addToken('employee') },
      { key: 'code', label: 'Employee Code', onSelect: () => addToken('code') },
      { key: 'date', label: 'Date (YYYY-MM-DD)', onSelect: () => addToken('date') },
      { key: 'note', label: 'Note', onSelect: () => addToken('note') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setStatusFilters([]);
    setDateFrom('');
    setDateTo('');
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  const allSelected =
    filteredAttendances.length > 0 &&
    filteredAttendances.every((a) => selectedIds.includes(a.id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredAttendances.map((a) => a.id));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setAttendances((prev) => {
      const fromIndex = prev.findIndex((item) => item.id === fromId);
      const toIndex = prev.findIndex((item) => item.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  function toggleGroupCollapsed(key: string) {
    setCollapsedGroups((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function openModal(mode: ModalMode = 'quick') {
    setModalMode(mode);
    setNote('');
    setModalOpen(true);
  }

  async function handleQuickCheckIn() {
    if (!selectedEmployeeId) {
      toast.warning('Select employee', 'Please choose an employee first.');
      return;
    }
    setActing('in');
    try {
      await attendanceApi.checkIn({
        employee_id: selectedEmployeeId,
        source: 'web',
        note: note.trim() || null,
      });
      toast.success('Checked in', 'Employee check-in recorded.');
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(
        'Check-in failed',
        err instanceof ApiError ? err.message : 'Unable to check in.'
      );
    } finally {
      setActing(null);
    }
  }

  async function handleQuickCheckOut() {
    if (!selectedEmployeeId) {
      toast.warning('Select employee', 'Please choose an employee first.');
      return;
    }
    setActing('out');
    try {
      await attendanceApi.checkOut({
        employee_id: selectedEmployeeId,
        source: 'web',
        note: note.trim() || null,
      });
      toast.success('Checked out', 'Employee check-out recorded.');
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(
        'Check-out failed',
        err instanceof ApiError ? err.message : 'Unable to check out.'
      );
    } finally {
      setActing(null);
    }
  }

  async function handleManualCreate(e: FormEvent) {
    e.preventDefault();
    if (!selectedEmployeeId || !manualDate) {
      toast.warning('Missing fields', 'Select an employee and attendance date.');
      return;
    }

    const checkInIso = manualCheckIn ? `${manualDate}T${manualCheckIn}:00` : null;
    const checkOutIso = manualCheckOut ? `${manualDate}T${manualCheckOut}:00` : null;

    let workedMinutes = 0;
    if (checkInIso && checkOutIso) {
      const diff = Math.floor(
        (new Date(checkOutIso).getTime() - new Date(checkInIso).getTime()) / 60000
      );
      if (diff < 0) {
        toast.warning('Invalid times', 'Check-out time must be after check-in time.');
        return;
      }
      workedMinutes = diff;
    }

    setActing('manual');
    try {
      await attendanceApi.create({
        employee_id: selectedEmployeeId,
        attendance_date: manualDate,
        check_in_at: checkInIso,
        check_out_at: checkOutIso,
        check_in_source: 'manual',
        check_out_source: checkOutIso ? 'manual' : null,
        check_in_note: note.trim() || null,
        status: manualStatus,
        worked_minutes: workedMinutes,
      });
      toast.success('Attendance added', 'Manual attendance record saved.');
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to create record.'
      );
    } finally {
      setActing(null);
    }
  }

  async function handleDeleteSelected() {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map((id) => attendanceApi.remove(id))
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(
          'Attendance deleted',
          `${succeeded} record${succeeded > 1 ? 's' : ''} removed.`
        );
      }
      if (failed > 0) {
        toast.error(
          'Some deletes failed',
          `${failed} record${failed > 1 ? 's' : ''} could not be deleted.`
        );
      }
      await loadAll();
    } finally {
      setBulkDeleting(false);
    }
  }

  function handleExportCsv() {
    if (filteredAttendances.length === 0) return;
    const headers = ['Employee', 'Code', 'Date', 'Schedule', 'Check In', 'Check Out', 'Worked', 'Status'];
    const rows = filteredAttendances.map((item) => {
      const emp = employeeMap.get(item.employee_id);
      return [
        emp ? `${emp.first_name} ${emp.last_name}` : item.employee_id,
        emp?.employee_code ?? '',
        item.attendance_date,
        item.work_schedule?.name ?? 'Default',
        formatTime(item.check_in_at),
        formatTime(item.check_out_at),
        formatDuration(item.worked_minutes),
        item.status,
      ];
    });
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'attendance-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const visibleColCount =
    1 +
    ['employee', 'date', 'schedule', 'check_in', 'check_out', 'worked', 'status'].filter((k) =>
      showCol(k)
    ).length;

  function renderAttendanceRow(item: AttendanceResponse) {
    const isSelected = selectedIds.includes(item.id);
    const isDragged = draggedId === item.id;
    const isDragOver = dragOverId === item.id && draggedId !== item.id;
    const emp = employeeMap.get(item.employee_id);
    const fullName = emp ? `${emp.first_name} ${emp.last_name}` : item.employee_id;
    const initials = emp
      ? `${emp.first_name[0] ?? ''}${emp.last_name[0] ?? ''}`.toUpperCase()
      : 'EM';

    return (
      <tr
        key={item.id}
        draggable
        onDragStart={() => setDraggedId(item.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== item.id) setDragOverId(item.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, item.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        className={`transition ${isDragged ? 'opacity-50' : ''} ${
          isDragOver
            ? 'bg-primary/10 ring-2 ring-inset ring-primary/50 dark:bg-[#22D3EE]/15 dark:ring-[#22D3EE]/50'
            : isSelected
              ? 'bg-primary/5 dark:bg-[#22D3EE]/10'
              : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.03]'
        }`}
      >
        <td className="w-16 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label={`Select attendance ${fullName}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(item.id)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
            <span
              title="Drag to reorder"
              className="cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="9" cy="6" r="1.5" />
                <circle cx="15" cy="6" r="1.5" />
                <circle cx="9" cy="12" r="1.5" />
                <circle cx="15" cy="12" r="1.5" />
                <circle cx="9" cy="18" r="1.5" />
                <circle cx="15" cy="18" r="1.5" />
              </svg>
            </span>
          </div>
        </td>
        {showCol('employee') && (
          <td className="px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-semibold text-primary ring-1 ring-primary/20 dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
                {initials}
              </span>
              <div className="min-w-0">
                <div className="truncate font-medium text-slate-900 dark:text-[#F1F5F9]">
                  {fullName}
                </div>
                {emp && (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {emp.employee_code}
                  </div>
                )}
              </div>
            </div>
          </td>
        )}
        {showCol('date') && (
          <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
            {item.attendance_date}
          </td>
        )}
        {showCol('schedule') && (
          <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {item.work_schedule?.name ?? 'Default'}
          </td>
        )}
        {showCol('check_in') && (
          <td className="px-4 py-3.5 text-xs">
            <div className="font-mono font-medium text-slate-900 dark:text-[#F1F5F9]">
              {formatTime(item.check_in_at)}
            </div>
            <div className="text-[11px] capitalize text-slate-400">
              {item.check_in_source}
              {item.late_minutes > 0 && (
                <span className="ml-1.5 text-amber-600 dark:text-amber-400">
                  +{item.late_minutes}m late
                </span>
              )}
            </div>
          </td>
        )}
        {showCol('check_out') && (
          <td className="px-4 py-3.5 text-xs">
            <div className="font-mono font-medium text-slate-900 dark:text-[#F1F5F9]">
              {formatTime(item.check_out_at)}
            </div>
            {item.early_leave_minutes > 0 && (
              <div className="text-[11px] text-amber-600 dark:text-amber-400">
                -{item.early_leave_minutes}m early
              </div>
            )}
          </td>
        )}
        {showCol('worked') && (
          <td className="px-4 py-3.5 text-xs">
            <div className="font-medium tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {formatDuration(item.worked_minutes)}
            </div>
            {item.overtime_minutes > 0 && (
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                +{formatDuration(item.overtime_minutes)} OT
              </div>
            )}
          </td>
        )}
        {showCol('status') && (
          <td className="px-4 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                STATUS_BADGE[item.status]
              }`}
            >
              {item.status.replace(/_/g, ' ')}
            </span>
          </td>
        )}
      </tr>
    );
  }

  function renderAttendanceCard(item: AttendanceResponse) {
    const isSelected = selectedIds.includes(item.id);
    const isDragged = draggedId === item.id;
    const isDragOver = dragOverId === item.id && draggedId !== item.id;
    const emp = employeeMap.get(item.employee_id);
    const fullName = emp ? `${emp.first_name} ${emp.last_name}` : item.employee_id;

    return (
      <div
        key={item.id}
        draggable
        onDragStart={() => setDraggedId(item.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== item.id) setDragOverId(item.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, item.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        className={`flex flex-col justify-between rounded-2xl border p-4 shadow-2xs transition hover:shadow-md ${
          isDragged ? 'opacity-50' : ''
        } ${
          isDragOver
            ? 'border-primary ring-2 ring-primary/40 dark:border-[#22D3EE] dark:ring-[#22D3EE]/40'
            : isSelected
              ? 'border-primary bg-primary/5 dark:border-[#22D3EE] dark:bg-[#22D3EE]/10'
              : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-cyan-500/35'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                {item.attendance_date}
              </span>
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                  STATUS_BADGE[item.status]
                }`}
              >
                {item.status.replace(/_/g, ' ')}
              </span>
            </div>
            <h3 className="mt-2 truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {fullName}
            </h3>
            {emp && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {emp.employee_code} · {item.work_schedule?.name ?? 'Default'}
              </p>
            )}
          </div>
          <input
            type="checkbox"
            aria-label={`Select attendance ${fullName}`}
            checked={isSelected}
            onChange={() => toggleSelectOne(item.id)}
            className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
          />
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
          <span className="font-mono">
            {formatTime(item.check_in_at)} – {formatTime(item.check_out_at)}
          </span>
          <span className="font-semibold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {formatDuration(item.worked_minutes)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Attendance Logs
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Review employee attendance records and record check-ins or check-outs.
        </p>
      </div>

      {/* Odoo-style Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Left: Add + Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openModal('quick')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Attendance
          </button>

          {selectedIds.length > 0 && (
            <div ref={actionsRef} className="relative">
              <button
                type="button"
                disabled={bulkDeleting}
                onClick={() => setActionsOpen((o) => !o)}
                aria-expanded={actionsOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
              >
                <span>Actions ({selectedIds.length})</span>
                <svg
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    actionsOpen ? 'rotate-180' : ''
                  }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {actionsOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full z-40 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    disabled={bulkDeleting}
                    onClick={() => {
                      setActionsOpen(false);
                      handleDeleteSelected();
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    Delete Selected
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-white/[0.08]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsOpen(false);
                      setSelectedIds([]);
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.06]"
                  >
                    Clear Selection
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center: Odoo Search Bar */}
        <div className="w-full min-w-[260px] flex-1 lg:max-w-xl">
          <OdooSearchBar
            query={search}
            onQueryChange={setSearch}
            facets={facets}
            filterSections={filterSections}
            groupByOptions={[
              {
                id: 'status',
                label: 'Status',
                active: groupBy === 'status',
                onToggle: () => {
                  setGroupBy((g) => (g === 'status' ? 'none' : 'status'));
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'date',
                label: 'Date',
                active: groupBy === 'date',
                onToggle: () => {
                  setGroupBy((g) => (g === 'date' ? 'none' : 'date'));
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'schedule',
                label: 'Schedule',
                active: groupBy === 'schedule',
                onToggle: () => {
                  setGroupBy((g) => (g === 'schedule' ? 'none' : 'schedule'));
                  setCollapsedGroups([]);
                },
              },
            ]}
            fieldSuggestions={fieldSuggestions}
            onClearAll={clearAllSearch}
            placeholder="Search by employee, code, date, or note..."
          />
        </div>

        {/* Right: Date Range + Export + Sort + Icon View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Date from"
            className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-primary focus:outline-none dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Date to"
            className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-primary focus:outline-none dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredAttendances.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]"
          >
            <svg className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Export</span>
          </button>

          <div ref={sortRef} className="relative">
            <button
              type="button"
              onClick={() => setSortOpen((o) => !o)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]"
            >
              <svg className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="m3 16 4 4 4-4" />
                <path d="M7 20V4" />
                <path d="m21 8-4-4-4 4" />
                <path d="M17 4v16" />
              </svg>
              <span>Sort: {SORT_LABELS[sortBy]}</span>
            </button>
            {sortOpen && (
              <div className="absolute right-0 top-full z-40 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
                {(Object.keys(SORT_LABELS) as (keyof typeof SORT_LABELS)[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSortBy(key);
                      setSortOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                      sortBy === key
                        ? 'bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>{SORT_LABELS[key]}</span>
                    {sortBy === key && <span>✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="inline-flex h-9 items-center overflow-hidden rounded-xl border border-slate-200 bg-white p-0.5 dark:border-white/[0.1] dark:bg-[#080F1F]">
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                viewMode === 'list'
                  ? 'bg-primary text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Kanban view"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                viewMode === 'kanban'
                  ? 'bg-primary text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Present
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {stats.present}
            </p>
          </div>
          <span className="ml-auto text-xs tabular-nums text-slate-400">records</span>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Late Arrivals
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {stats.late}
            </p>
          </div>
          <span className="ml-auto text-xs tabular-nums text-slate-400">records</span>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-[#06B6D4]/15 dark:text-[#22D3EE]">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M12 20V10" />
              <path d="M18 20V4" />
              <path d="M6 20v-4" />
            </svg>
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Worked
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {formatDuration(stats.workedMinutes)}
            </p>
          </div>
          <span className="ml-auto text-xs tabular-nums text-slate-400">
            {filteredAttendances.length} total
          </span>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-12 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.06]"
            />
          ))}
        </div>
      ) : filteredAttendances.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
          No attendance records found. Click &quot;+ Add Attendance&quot; to record check-in/out.
        </div>
      ) : (
        <>
          {viewMode === 'list' && (
            <div className="hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
                  <th className="w-16 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label="Select all attendance records"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                      />
                      <ColumnVisibilityMenu
                        columns={[
                          { key: 'employee', label: 'Employee' },
                          { key: 'date', label: 'Date' },
                          { key: 'schedule', label: 'Schedule' },
                          { key: 'check_in', label: 'Check In' },
                          { key: 'check_out', label: 'Check Out' },
                          { key: 'worked', label: 'Worked' },
                          { key: 'status', label: 'Status' },
                        ]}
                        visibleKeys={visibleCols}
                        onChange={setVisibleCols}
                      />
                    </div>
                  </th>
                  {showCol('employee') && <th className="px-4 py-3.5">Employee</th>}
                  {showCol('date') && <th className="px-4 py-3.5">Date</th>}
                  {showCol('schedule') && <th className="px-4 py-3.5">Schedule</th>}
                  {showCol('check_in') && <th className="px-4 py-3.5">Check In</th>}
                  {showCol('check_out') && <th className="px-4 py-3.5">Check Out</th>}
                  {showCol('worked') && <th className="px-4 py-3.5">Worked</th>}
                  {showCol('status') && <th className="px-4 py-3.5">Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {groupBy === 'none'
                  ? filteredAttendances.map((item) => renderAttendanceRow(item))
                  : groupedAttendances.map((group) => {
                      const isCollapsed = collapsedGroups.includes(group.key);
                      return (
                        <Fragment key={group.key}>
                          <tr
                            onClick={() => toggleGroupCollapsed(group.key)}
                            className="cursor-pointer bg-slate-50/90 hover:bg-slate-100/80 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
                          >
                            <td
                              colSpan={visibleColCount}
                              className="px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-slate-400">
                                  {isCollapsed ? '▶' : '▼'}
                                </span>
                                <span>{group.label}</span>
                                <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                  {group.items.length}
                                </span>
                              </div>
                            </td>
                          </tr>
                          {!isCollapsed &&
                            group.items.map((item) => renderAttendanceRow(item))}
                        </Fragment>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </div>
          )}
          <div className={viewMode === 'kanban' ? 'space-y-6' : 'space-y-6 lg:hidden'}>
            {groupedAttendances.map((group) => (
            <div key={group.key} className="space-y-3">
              {groupBy !== 'none' && (
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {group.label}
                  </h2>
                  <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    {group.items.length}
                  </span>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((item) => renderAttendanceCard(item))}
              </div>
            </div>
          ))}
          </div>
        </>
      )}

      {/* Add Attendance Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Add Attendance
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Select an employee to record check-in/out or a manual attendance entry.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.08] dark:hover:text-slate-200"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-white/[0.08] dark:bg-[#080F1F]">
              <button
                type="button"
                onClick={() => setModalMode('quick')}
                className={`rounded-lg py-2 text-xs font-medium transition ${
                  modalMode === 'quick'
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
                }`}
              >
                Check-In / Check-Out
              </button>
              <button
                type="button"
                onClick={() => setModalMode('manual')}
                className={`rounded-lg py-2 text-xs font-medium transition ${
                  modalMode === 'manual'
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
                }`}
              >
                Manual Entry
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Employee *
                </label>
                <Select
                  ariaLabel="Select employee"
                  value={selectedEmployeeId}
                  onChange={setSelectedEmployeeId}
                  placeholder="Select employee..."
                  options={[
                    { value: '', label: 'Select employee...' },
                    ...employees.map((emp) => ({
                      value: emp.id,
                      label: `${emp.first_name} ${emp.last_name} (${emp.employee_code})`,
                    })),
                  ]}
                />
              </div>

              {modalMode === 'quick' ? (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Note (optional)
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Office check-in, remote, client visit..."
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      disabled={acting !== null}
                      onClick={handleQuickCheckIn}
                      className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-500 disabled:opacity-60"
                    >
                      {acting === 'in' ? 'Checking in...' : 'Check In'}
                    </button>
                    <button
                      type="button"
                      disabled={acting !== null}
                      onClick={handleQuickCheckOut}
                      className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-primary/90 disabled:opacity-60"
                    >
                      {acting === 'out' ? 'Checking out...' : 'Check Out'}
                    </button>
                  </div>
                </>
              ) : (
                <form onSubmit={handleManualCreate} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Date *
                      </label>
                      <input
                        type="date"
                        value={manualDate}
                        onChange={(e) => setManualDate(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Status
                      </label>
                      <Select
                        ariaLabel="Attendance status"
                        value={manualStatus}
                        onChange={(val) =>
                          setManualStatus(val as AttendanceStatus)
                        }
                        capitalize
                        options={STATUS_OPTIONS.map((st) => ({
                          value: st,
                          label: st.replace(/_/g, ' '),
                        }))}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Check-In Time
                      </label>
                      <input
                        type="time"
                        value={manualCheckIn}
                        onChange={(e) => setManualCheckIn(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Check-Out Time
                      </label>
                      <input
                        type="time"
                        value={manualCheckOut}
                        onChange={(e) => setManualCheckOut(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Note (optional)
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Manual entry by HR..."
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={acting !== null}
                      className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-primary/90 disabled:opacity-60"
                    >
                      {acting === 'manual' ? 'Saving...' : 'Save Record'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

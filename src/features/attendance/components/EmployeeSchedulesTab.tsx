'use client';

import {
  Fragment,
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
  employeeWorkScheduleApi,
  type EmployeeWorkScheduleResponse,
  type WorkScheduleResponse,
} from '@/services/attendance';
import type { EmployeeResponse } from '@/services/employee';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

const SORT_LABELS = {
  default: 'Default',
  from_desc: 'Effective From (Newest)',
  from_asc: 'Effective From (Oldest)',
  employee_asc: 'Employee (A–Z)',
} as const;

interface EmployeeSchedulesTabProps {
  assignments: EmployeeWorkScheduleResponse[];
  employees: EmployeeResponse[];
  schedules: WorkScheduleResponse[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

export function EmployeeSchedulesTab({
  assignments: initialAssignments,
  employees,
  schedules,
  loading,
  onRefresh,
}: EmployeeSchedulesTabProps) {
  const [assignments, setAssignments] =
    useState<EmployeeWorkScheduleResponse[]>(initialAssignments);

  useEffect(() => {
    setAssignments(initialAssignments);
  }, [initialAssignments]);

  const [showAdd, setShowAdd] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [workScheduleId, setWorkScheduleId] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [effectiveTo, setEffectiveTo] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Odoo toolbar state
  const [search, setSearch] = useState('');
  const [scheduleFilters, setScheduleFilters] = useState<string[]>([]);
  const [rangeFilters, setRangeFilters] = useState<('ongoing' | 'fixed')[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'employee' | 'code' | 'schedule' | 'notes'; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<'none' | 'schedule' | 'range'>('none');
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState<keyof typeof SORT_LABELS>('default');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [visibleCols, setVisibleCols] = useState<string[]>([
    'employee',
    'schedule',
    'shift_hours',
    'effective_range',
    'notes',
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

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

  const employeeMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees]
  );

  const scheduleMap = useMemo(
    () => new Map(schedules.map((s) => [s.id, s])),
    [schedules]
  );

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = assignments.filter((item) => {
      if (
        scheduleFilters.length > 0 &&
        !scheduleFilters.includes(item.work_schedule_id)
      ) {
        return false;
      }
      if (rangeFilters.length > 0) {
        const isOngoing = !item.effective_to;
        const matchRange = rangeFilters.some((rf) =>
          rf === 'ongoing' ? isOngoing : !isOngoing
        );
        if (!matchRange) return false;
      }
      const emp = employeeMap.get(item.employee_id);
      const empName = emp
        ? `${emp.first_name} ${emp.last_name}`.toLowerCase()
        : '';
      const empCode = emp?.employee_code.toLowerCase() ?? '';
      const schedName = (
        item.work_schedule?.name ??
        scheduleMap.get(item.work_schedule_id)?.name ??
        ''
      ).toLowerCase();
      const itemNotes = (item.notes ?? '').toLowerCase();

      for (const tok of searchTokens) {
        const tv = tok.value.toLowerCase();
        if (tok.field === 'employee' && !empName.includes(tv)) return false;
        if (tok.field === 'code' && !empCode.includes(tv)) return false;
        if (tok.field === 'schedule' && !schedName.includes(tv)) return false;
        if (tok.field === 'notes' && !itemNotes.includes(tv)) return false;
        if (
          tok.field === 'all' &&
          !(
            empName.includes(tv) ||
            empCode.includes(tv) ||
            schedName.includes(tv) ||
            itemNotes.includes(tv)
          )
        ) {
          return false;
        }
      }

      if (q) {
        const matchQ =
          empName.includes(q) ||
          empCode.includes(q) ||
          schedName.includes(q) ||
          itemNotes.includes(q);
        if (!matchQ) return false;
      }
      return true;
    });

    if (sortBy === 'default') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'from_desc') {
        return b.effective_from.localeCompare(a.effective_from);
      }
      if (sortBy === 'from_asc') {
        return a.effective_from.localeCompare(b.effective_from);
      }
      const empA = employeeMap.get(a.employee_id);
      const empB = employeeMap.get(b.employee_id);
      const nameA = empA ? `${empA.first_name} ${empA.last_name}` : a.employee_id;
      const nameB = empB ? `${empB.first_name} ${empB.last_name}` : b.employee_id;
      return nameA.localeCompare(nameB);
    });
  }, [
    assignments,
    search,
    scheduleFilters,
    rangeFilters,
    searchTokens,
    sortBy,
    employeeMap,
    scheduleMap,
  ]);

  const groupedAssignments = useMemo(() => {
    if (groupBy === 'none') {
      return [{ key: 'all', label: '', items: filteredAssignments }];
    }
    const groups = new Map<
      string,
      { label: string; items: EmployeeWorkScheduleResponse[] }
    >();
    for (const item of filteredAssignments) {
      let key = 'other';
      let label = 'Other';
      if (groupBy === 'schedule') {
        key = item.work_schedule_id;
        label =
          item.work_schedule?.name ??
          scheduleMap.get(item.work_schedule_id)?.name ??
          'Unknown Schedule';
      } else if (groupBy === 'range') {
        key = item.effective_to ? 'fixed' : 'ongoing';
        label = item.effective_to ? 'Fixed Date Range' : 'Ongoing';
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
  }, [filteredAssignments, groupBy, scheduleMap]);

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const sid of scheduleFilters) {
      list.push({
        id: `sched-${sid}`,
        category: 'Schedule',
        label: scheduleMap.get(sid)?.name ?? sid,
        group: 'filter',
        onRemove: () =>
          setScheduleFilters((prev) => prev.filter((x) => x !== sid)),
      });
    }
    for (const rf of rangeFilters) {
      list.push({
        id: `range-${rf}`,
        category: 'Range',
        label: rf === 'ongoing' ? 'Ongoing' : 'Fixed Range',
        group: 'filter',
        onRemove: () => setRangeFilters((prev) => prev.filter((x) => x !== rf)),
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
        label: groupBy === 'schedule' ? 'Work Schedule' : 'Date Range',
        group: 'groupby',
        onRemove: () => {
          setGroupBy('none');
          setCollapsedGroups([]);
        },
      });
    }
    return list;
  }, [scheduleFilters, rangeFilters, searchTokens, groupBy, scheduleMap]);

  const filterSections: SearchFilterSection[] = useMemo(
    () => [
      ...(schedules.length > 0
        ? [
            {
              title: 'Work Schedule',
              options: schedules.map((s) => ({
                id: s.id,
                label: s.name,
                active: scheduleFilters.includes(s.id),
                onToggle: () =>
                  setScheduleFilters((prev) =>
                    prev.includes(s.id)
                      ? prev.filter((x) => x !== s.id)
                      : [...prev, s.id]
                  ),
              })),
            },
          ]
        : []),
      {
        title: 'Effective Range',
        options: [
          {
            id: 'ongoing',
            label: 'Ongoing',
            active: rangeFilters.includes('ongoing'),
            onToggle: () =>
              setRangeFilters((prev) =>
                prev.includes('ongoing')
                  ? prev.filter((x) => x !== 'ongoing')
                  : [...prev, 'ongoing']
              ),
          },
          {
            id: 'fixed',
            label: 'Fixed End Date',
            active: rangeFilters.includes('fixed'),
            onToggle: () =>
              setRangeFilters((prev) =>
                prev.includes('fixed')
                  ? prev.filter((x) => x !== 'fixed')
                  : [...prev, 'fixed']
              ),
          },
        ],
      },
    ],
    [schedules, scheduleFilters, rangeFilters]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'employee' | 'code' | 'schedule' | 'notes') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'employee', label: 'Employee Name', onSelect: () => addToken('employee') },
      { key: 'code', label: 'Employee Code', onSelect: () => addToken('code') },
      { key: 'schedule', label: 'Work Schedule', onSelect: () => addToken('schedule') },
      { key: 'notes', label: 'Notes', onSelect: () => addToken('notes') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setScheduleFilters([]);
    setRangeFilters([]);
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  const allSelected =
    filteredAssignments.length > 0 &&
    filteredAssignments.every((a) => selectedIds.includes(a.id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredAssignments.map((a) => a.id));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setAssignments((prev) => {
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

  async function handleAssign(e: FormEvent) {
    e.preventDefault();
    if (!employeeId || !workScheduleId || !effectiveFrom) {
      toast.warning(
        'Missing fields',
        'Please select an employee, work schedule, and effective start date.'
      );
      return;
    }

    setSaving(true);
    try {
      await employeeWorkScheduleApi.create({
        employee_id: employeeId,
        work_schedule_id: workScheduleId,
        effective_from: effectiveFrom,
        effective_to: effectiveTo || null,
        notes: notes.trim() || null,
      });
      toast.success('Schedule assigned', 'Employee work schedule saved.');
      setEmployeeId('');
      setWorkScheduleId('');
      setEffectiveTo('');
      setNotes('');
      setShowAdd(false);
      await onRefresh();
    } catch (err) {
      toast.error(
        'Assignment failed',
        err instanceof ApiError ? err.message : 'Unable to assign work schedule.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map((id) => employeeWorkScheduleApi.remove(id))
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(
          'Assignments removed',
          `${succeeded} assignment${succeeded > 1 ? 's' : ''} removed.`
        );
      }
      if (failed > 0) {
        toast.error(
          'Some removals failed',
          `${failed} assignment${failed > 1 ? 's' : ''} could not be removed.`
        );
      }
      setSelectedIds([]);
      await onRefresh();
    } finally {
      setBulkBusy(false);
    }
  }

  function handleExportCsv() {
    if (filteredAssignments.length === 0) return;
    const headers = [
      'Employee',
      'Code',
      'Work Schedule',
      'Shift Hours',
      'Effective From',
      'Effective To',
      'Notes',
    ];
    const rows = filteredAssignments.map((item) => {
      const emp = employeeMap.get(item.employee_id);
      return [
        emp ? `${emp.first_name} ${emp.last_name}` : item.employee_id,
        emp?.employee_code ?? '',
        item.work_schedule?.name ?? item.work_schedule_id,
        item.work_schedule
          ? `${item.work_schedule.start_time.slice(0, 5)} – ${item.work_schedule.end_time.slice(0, 5)}`
          : '',
        item.effective_from,
        item.effective_to ?? 'Ongoing',
        item.notes ?? '',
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
    a.download = 'employee-schedules.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const visibleColCount =
    1 +
    ['employee', 'schedule', 'shift_hours', 'effective_range', 'notes'].filter(
      (k) => showCol(k)
    ).length;

  function renderAssignmentRow(item: EmployeeWorkScheduleResponse) {
    const isSelected = selectedIds.includes(item.id);
    const isDragged = draggedId === item.id;
    const isDragOver = dragOverId === item.id && draggedId !== item.id;
    const emp = employeeMap.get(item.employee_id);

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
              aria-label={`Select schedule for ${emp ? `${emp.first_name} ${emp.last_name}` : item.employee_id}`}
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
          <td className="px-5 py-3.5">
            <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
              {emp ? `${emp.first_name} ${emp.last_name}` : item.employee_id}
            </div>
            {emp && (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {emp.employee_code}
              </div>
            )}
          </td>
        )}
        {showCol('schedule') && (
          <td className="px-5 py-3.5 text-xs font-medium text-slate-700 dark:text-slate-200">
            <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
              {item.work_schedule?.name ?? item.work_schedule_id}
            </span>
          </td>
        )}
        {showCol('shift_hours') && (
          <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
            {item.work_schedule
              ? `${item.work_schedule.start_time.slice(0, 5)} – ${item.work_schedule.end_time.slice(0, 5)}`
              : '—'}
          </td>
        )}
        {showCol('effective_range') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {item.effective_from} → {item.effective_to ?? 'Ongoing'}
          </td>
        )}
        {showCol('notes') && (
          <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
            {item.notes ?? '—'}
          </td>
        )}
      </tr>
    );
  }

  function renderAssignmentCard(item: EmployeeWorkScheduleResponse) {
    const isSelected = selectedIds.includes(item.id);
    const isDragged = draggedId === item.id;
    const isDragOver = dragOverId === item.id && draggedId !== item.id;
    const emp = employeeMap.get(item.employee_id);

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
            <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
              {item.work_schedule?.name ?? item.work_schedule_id}
            </span>
            <h3 className="mt-2 truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {emp ? `${emp.first_name} ${emp.last_name}` : item.employee_id}
            </h3>
            {emp && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {emp.employee_code}
              </p>
            )}
            {item.notes && (
              <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                {item.notes}
              </p>
            )}
          </div>
          <input
            type="checkbox"
            aria-label={`Select schedule for ${emp ? `${emp.first_name} ${emp.last_name}` : item.employee_id}`}
            checked={isSelected}
            onChange={() => toggleSelectOne(item.id)}
            className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
          <span className="font-mono">
            {item.work_schedule
              ? `${item.work_schedule.start_time.slice(0, 5)} – ${item.work_schedule.end_time.slice(0, 5)}`
              : '—'}
          </span>
          <span>
            {item.effective_from} → {item.effective_to ?? 'Ongoing'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Odoo-style Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Left: Add + Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAdd((prev) => !prev)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            {showAdd ? 'Close' : '+ Assign Schedule'}
          </button>

          {selectedIds.length > 0 && (
            <div ref={actionsRef} className="relative">
              <button
                type="button"
                disabled={bulkBusy}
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
                    disabled={bulkBusy}
                    onClick={() => {
                      setActionsOpen(false);
                      handleBulkDelete();
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    Remove Selected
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
                id: 'schedule',
                label: 'Work Schedule',
                active: groupBy === 'schedule',
                onToggle: () => {
                  setGroupBy((g) => (g === 'schedule' ? 'none' : 'schedule'));
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'range',
                label: 'Date Range',
                active: groupBy === 'range',
                onToggle: () => {
                  setGroupBy((g) => (g === 'range' ? 'none' : 'range'));
                  setCollapsedGroups([]);
                },
              },
            ]}
            fieldSuggestions={fieldSuggestions}
            onClearAll={clearAllSearch}
            placeholder="Search by employee, code, schedule, or notes..."
          />
        </div>

        {/* Right: Export + Sort + Icon View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredAssignments.length === 0}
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
              <div className="absolute right-0 top-full z-40 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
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

      {/* Collapsible Assign Form */}
      {showAdd && (
        <form
          onSubmit={handleAssign}
          className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-white/[0.08]">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Assign Employee Schedule
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Override the company default schedule for an individual employee.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
              >
                {saving ? 'Assigning...' : 'Assign Schedule'}
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Employee *
              </label>
              <Select
                ariaLabel="Employee"
                value={employeeId}
                onChange={setEmployeeId}
                placeholder="Select employee"
                options={[
                  { value: '', label: 'Select employee' },
                  ...employees.map((emp) => ({
                    value: emp.id,
                    label: `${emp.first_name} ${emp.last_name} (${emp.employee_code})`,
                  })),
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Work Schedule *
              </label>
              <Select
                ariaLabel="Work Schedule"
                value={workScheduleId}
                onChange={setWorkScheduleId}
                placeholder="Select schedule"
                options={[
                  { value: '', label: 'Select schedule' },
                  ...schedules.map((s) => ({
                    value: s.id,
                    label: `${s.name} (${s.start_time.slice(0, 5)}-${s.end_time.slice(0, 5)})`,
                  })),
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Effective From *
              </label>
              <input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Effective To
              </label>
              <input
                type="date"
                value={effectiveTo}
                onChange={(e) => setEffectiveTo(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </form>
      )}

      {/* Main Content */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
          Loading employee schedules...
        </div>
      ) : filteredAssignments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
          No custom employee schedule assignments found. Employees use the default company schedule.
        </div>
      ) : (
        <>
          {viewMode === 'list' && (
            <div className="hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
                  <th className="w-16 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label="Select all schedule assignments"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                      />
                      <ColumnVisibilityMenu
                        columns={[
                          { key: 'employee', label: 'Employee' },
                          { key: 'schedule', label: 'Work Schedule' },
                          { key: 'shift_hours', label: 'Shift Hours' },
                          { key: 'effective_range', label: 'Effective Range' },
                          { key: 'notes', label: 'Notes' },
                        ]}
                        visibleKeys={visibleCols}
                        onChange={setVisibleCols}
                      />
                    </div>
                  </th>
                  {showCol('employee') && <th className="px-5 py-3.5">Employee</th>}
                  {showCol('schedule') && <th className="px-5 py-3.5">Work Schedule</th>}
                  {showCol('shift_hours') && <th className="px-5 py-3.5">Shift Hours</th>}
                  {showCol('effective_range') && <th className="px-5 py-3.5">Effective Range</th>}
                  {showCol('notes') && <th className="px-5 py-3.5">Notes</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {groupBy === 'none'
                  ? filteredAssignments.map((item) => renderAssignmentRow(item))
                  : groupedAssignments.map((group) => {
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
                            group.items.map((item) => renderAssignmentRow(item))}
                        </Fragment>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </div>
          )}
          <div className={viewMode === 'kanban' ? 'space-y-6' : 'space-y-6 lg:hidden'}>
            {groupedAssignments.map((group) => (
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
                {group.items.map((item) => renderAssignmentCard(item))}
              </div>
            </div>
          ))}
          </div>
        </>
      )}
    </div>
  );
}

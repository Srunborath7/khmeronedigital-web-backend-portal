'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ColumnVisibilityMenu } from '@/components/ui/DataTable';
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from '@/components/ui/OdooSearchBar';
import {
  employeeApi,
  type EmployeeResponse,
  type EmployeeStatus,
} from '@/services/employee';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const STATUS_BADGE: Record<EmployeeStatus, string> = {
  active:
    'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  on_leave:
    'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  probation:
    'bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  terminated:
    'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  resigned:
    'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-white/10 dark:text-slate-300 dark:border-white/10',
};

const STATUS_OPTIONS: EmployeeStatus[] = [
  'active',
  'on_leave',
  'probation',
  'terminated',
  'resigned',
];

const SORT_LABELS = {
  default: 'Default',
  hire_desc: 'Hire Date (Newest)',
  name_asc: 'Name (A–Z)',
  code_asc: 'Code (A–Z)',
  position_asc: 'Position (A–Z)',
} as const;

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export default function EmployeePage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilters, setStatusFilters] = useState<EmployeeStatus[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'name' | 'code' | 'email' | 'position'; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<'none' | 'status' | 'employment_type' | 'gender'>('none');
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState<keyof typeof SORT_LABELS>('hire_desc');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [visibleCols, setVisibleCols] = useState<string[]>([
    'employee',
    'hire_date',
    'gender',
    'position',
    'type',
    'status',
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const raw = localStorage.getItem('fp_emp_favorites');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return new Set(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return new Set();
  });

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

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const res = await employeeApi.list();
      setEmployees(res.data ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load employees.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    employeeApi
      .list()
      .then((res) => {
        if (active) setEmployees(res.data ?? []);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load employees.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function toggleFavorite(id: string) {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem('fp_emp_favorites', JSON.stringify([...next]));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = employees.filter((emp) => {
      if (statusFilters.length > 0 && !statusFilters.includes(emp.status)) {
        return false;
      }
      if (favoritesOnly && !favoriteIds.has(emp.id)) {
        return false;
      }
      const fullName = `${emp.first_name} ${emp.last_name}`.toLowerCase();
      for (const tok of searchTokens) {
        const tv = tok.value.toLowerCase();
        if (tok.field === 'name' && !fullName.includes(tv)) return false;
        if (tok.field === 'code' && !emp.employee_code.toLowerCase().includes(tv)) return false;
        if (tok.field === 'email' && !emp.email.toLowerCase().includes(tv)) return false;
        if (tok.field === 'position' && !(emp.position ?? '').toLowerCase().includes(tv)) return false;
        if (
          tok.field === 'all' &&
          !(
            fullName.includes(tv) ||
            emp.email.toLowerCase().includes(tv) ||
            emp.employee_code.toLowerCase().includes(tv) ||
            (emp.position ?? '').toLowerCase().includes(tv)
          )
        ) {
          return false;
        }
      }
      if (q) {
        const matchQ =
          fullName.includes(q) ||
          emp.email.toLowerCase().includes(q) ||
          emp.employee_code.toLowerCase().includes(q) ||
          (emp.position ?? '').toLowerCase().includes(q);
        if (!matchQ) return false;
      }
      return true;
    });

    if (sortBy === 'default') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'hire_desc') {
        return b.hire_date.localeCompare(a.hire_date);
      }
      if (sortBy === 'name_asc') {
        return `${a.first_name} ${a.last_name}`.localeCompare(
          `${b.first_name} ${b.last_name}`
        );
      }
      if (sortBy === 'code_asc') {
        return a.employee_code.localeCompare(b.employee_code);
      }
      return (a.position ?? '').localeCompare(b.position ?? '');
    });
  }, [employees, search, statusFilters, favoritesOnly, favoriteIds, searchTokens, sortBy]);

  const groupedEmployees = useMemo(() => {
    if (groupBy === 'none') {
      return [{ key: 'all', label: '', items: filteredAndSorted }];
    }
    const groups = new Map<string, { label: string; items: EmployeeResponse[] }>();
    for (const emp of filteredAndSorted) {
      let key = 'other';
      let label = 'Other';
      if (groupBy === 'status') {
        key = emp.status;
        label = emp.status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      } else if (groupBy === 'employment_type') {
        key = emp.employment_type;
        label = emp.employment_type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      } else if (groupBy === 'gender') {
        key = emp.gender || 'other';
        label = (emp.gender || 'Other').replace(/\b\w/g, (c) => c.toUpperCase());
      }
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(emp);
      } else {
        groups.set(key, { label, items: [emp] });
      }
    }
    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      label: val.label,
      items: val.items,
    }));
  }, [filteredAndSorted, groupBy]);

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
    if (favoritesOnly) {
      list.push({
        id: 'favorites-only',
        category: 'Filter',
        label: 'Starred Only',
        group: 'filter',
        onRemove: () => setFavoritesOnly(false),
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
            : groupBy === 'employment_type'
              ? 'Employment Type'
              : 'Gender',
        group: 'groupby',
        onRemove: () => {
          setGroupBy('none');
          setCollapsedGroups([]);
        },
      });
    }
    return list;
  }, [statusFilters, favoritesOnly, searchTokens, groupBy]);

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
      {
        title: 'Quick Filters',
        options: [
          {
            id: 'favorites',
            label: 'Starred Employees',
            active: favoritesOnly,
            onToggle: () => setFavoritesOnly((prev) => !prev),
          },
        ],
      },
    ],
    [statusFilters, favoritesOnly]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'name' | 'code' | 'email' | 'position') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'name', label: 'Employee Name', onSelect: () => addToken('name') },
      { key: 'code', label: 'Employee Code', onSelect: () => addToken('code') },
      { key: 'email', label: 'Email', onSelect: () => addToken('email') },
      { key: 'position', label: 'Position', onSelect: () => addToken('position') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setStatusFilters([]);
    setFavoritesOnly(false);
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  const allVisibleSelected =
    filteredAndSorted.length > 0 &&
    filteredAndSorted.every((e) => selectedIds.includes(e.id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredAndSorted.map((e) => e.id));
    }
  }

  function toggleSelectRow(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setEmployees((prev) => {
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

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setError(null);
    const count = selectedIds.length;
    try {
      await Promise.all(selectedIds.map((id) => employeeApi.remove(id)));
      toast.success(
        'Employees deleted',
        `${count} ${count === 1 ? 'employee' : 'employees'} removed.`
      );
      await reload();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to delete selected.';
      setError(message);
      toast.error('Bulk delete failed', message);
    } finally {
      setBulkBusy(false);
    }
  }

  function handleExportCsv() {
    if (filteredAndSorted.length === 0) return;
    const headers = [
      'Code',
      'First Name',
      'Last Name',
      'Email',
      'Gender',
      'Position',
      'Type',
      'Status',
      'Hire Date',
    ];
    const rows = filteredAndSorted.map((e) => [
      e.employee_code,
      e.first_name,
      e.last_name,
      e.email,
      e.gender ?? '',
      e.position ?? '',
      e.employment_type,
      e.status,
      e.hire_date,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'employees.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  const activeCount = employees.filter((e) => e.status === 'active').length;
  const leaveOrProbationCount = employees.filter(
    (e) => e.status === 'on_leave' || e.status === 'probation'
  ).length;

  const visibleColCount =
    2 +
    ['employee', 'hire_date', 'gender', 'position', 'type', 'status'].filter((k) =>
      showCol(k)
    ).length;

  function renderEmployeeRow(emp: EmployeeResponse) {
    const isChecked = selectedIds.includes(emp.id);
    const isFav = favoriteIds.has(emp.id);
    const isDragged = draggedId === emp.id;
    const isDragOver = dragOverId === emp.id && draggedId !== emp.id;

    return (
      <tr
        key={emp.id}
        draggable
        onDragStart={() => setDraggedId(emp.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== emp.id) setDragOverId(emp.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, emp.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => router.push(`/employee/${emp.id}`)}
        className={`cursor-pointer transition ${
          isDragged ? 'opacity-50' : ''
        } ${
          isDragOver
            ? 'bg-primary/10 ring-2 ring-inset ring-primary/50 dark:bg-[#22D3EE]/15 dark:ring-[#22D3EE]/50'
            : isChecked
              ? 'bg-primary/5 dark:bg-[#22D3EE]/10'
              : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.03]'
        }`}
      >
        <td className="w-16 px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isChecked}
              onChange={() => toggleSelectRow(emp.id)}
              aria-label={`Select ${emp.employee_code}`}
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
        <td className="w-9 py-3.5 pl-0 pr-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => toggleFavorite(emp.id)}
            aria-label={`Star ${emp.first_name} ${emp.last_name}`}
            aria-pressed={isFav}
            className={`rounded p-1 transition-colors hover:bg-slate-100 dark:hover:bg-white/10 ${
              isFav ? 'text-amber-400' : 'text-slate-300 hover:text-amber-400'
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill={isFav ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
            </svg>
          </button>
        </td>
        {showCol('employee') && (
          <td className="px-4 py-3.5">
            <div className="min-w-0 max-w-[300px]">
              <p className="truncate font-medium text-slate-900 dark:text-[#F1F5F9]">
                {emp.first_name} {emp.last_name}
              </p>
              <p className="truncate text-xs tabular-nums text-slate-400">
                {emp.employee_code} · {emp.email}
              </p>
            </div>
          </td>
        )}
        {showCol('hire_date') && (
          <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {formatDate(emp.hire_date)}
          </td>
        )}
        {showCol('gender') && (
          <td className="px-4 py-3.5 text-xs capitalize text-slate-700 dark:text-slate-300">
            {emp.gender || 'Other'}
          </td>
        )}
        {showCol('position') && (
          <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {emp.position || '—'}
          </td>
        )}
        {showCol('type') && (
          <td className="whitespace-nowrap px-4 py-3.5 text-xs capitalize text-slate-500 dark:text-slate-400">
            {emp.employment_type.replace(/_/g, ' ')}
          </td>
        )}
        {showCol('status') && (
          <td className="px-4 py-3.5">
            <span
              className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                STATUS_BADGE[emp.status]
              }`}
            >
              {emp.status.replace(/_/g, ' ')}
            </span>
          </td>
        )}
      </tr>
    );
  }

  function renderEmployeeCard(emp: EmployeeResponse) {
    const isChecked = selectedIds.includes(emp.id);
    const isFav = favoriteIds.has(emp.id);
    const isDragged = draggedId === emp.id;
    const isDragOver = dragOverId === emp.id && draggedId !== emp.id;

    return (
      <div
        key={emp.id}
        draggable
        onDragStart={() => setDraggedId(emp.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== emp.id) setDragOverId(emp.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, emp.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => router.push(`/employee/${emp.id}`)}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-4 shadow-2xs transition hover:shadow-md ${
          isDragged ? 'opacity-50' : ''
        } ${
          isDragOver
            ? 'border-primary ring-2 ring-primary/40 dark:border-[#22D3EE] dark:ring-[#22D3EE]/40'
            : isChecked
              ? 'border-primary bg-primary/5 dark:border-[#22D3EE] dark:bg-[#22D3EE]/10'
              : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-cyan-500/35'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-primary dark:text-[#22D3EE]">
                {emp.employee_code}
              </span>
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                  STATUS_BADGE[emp.status]
                }`}
              >
                {emp.status.replace(/_/g, ' ')}
              </span>
            </div>
            <div
              className="flex items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => toggleFavorite(emp.id)}
                aria-label={`Star ${emp.first_name} ${emp.last_name}`}
                aria-pressed={isFav}
                className={`rounded p-1 transition-colors hover:bg-slate-100 dark:hover:bg-white/10 ${
                  isFav ? 'text-amber-400' : 'text-slate-300 hover:text-amber-400'
                }`}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill={isFav ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
                </svg>
              </button>
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleSelectRow(emp.id)}
                aria-label={`Select ${emp.employee_code}`}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
            </div>
          </div>
          <h3 className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            {emp.first_name} {emp.last_name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
            {emp.email}
          </p>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            {emp.position || 'No position'} ·{' '}
            <span className="capitalize">
              {emp.employment_type.replace(/_/g, ' ')}
            </span>
          </p>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400 dark:border-white/[0.08]">
          <span className="capitalize">{emp.gender || 'Other'}</span>
          <span>Hired {formatDate(emp.hire_date)}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Employees
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Manage employee directory, positions, employment types, and onboarding status.
        </p>
      </div>

      {/* Odoo-style Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Left: Add + Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/employee/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + New Employee
          </Link>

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
                  {selectedIds.length === 1 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActionsOpen(false);
                        router.push(`/employee/${selectedIds[0]}`);
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                    >
                      View / Edit Profile
                    </button>
                  )}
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
                id: 'employment_type',
                label: 'Employment Type',
                active: groupBy === 'employment_type',
                onToggle: () => {
                  setGroupBy((g) =>
                    g === 'employment_type' ? 'none' : 'employment_type'
                  );
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'gender',
                label: 'Gender',
                active: groupBy === 'gender',
                onToggle: () => {
                  setGroupBy((g) => (g === 'gender' ? 'none' : 'gender'));
                  setCollapsedGroups([]);
                },
              },
            ]}
            fieldSuggestions={fieldSuggestions}
            onClearAll={clearAllSearch}
            placeholder="Search by name, email, code, or position..."
          />
        </div>

        {/* Right: Export + Sort + Icon View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredAndSorted.length === 0}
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
              <div className="absolute right-0 top-full z-40 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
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

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Workforce
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {activeCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            On Leave / Probation
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {leaveOrProbationCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Directory
          </p>
          <div className="mt-1 flex items-baseline justify-between">
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {employees.length}
            </p>
            <span className="text-xs tabular-nums text-slate-400">
              {filteredAndSorted.length} shown
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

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
      ) : filteredAndSorted.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
          No employees found.
        </div>
      ) : (
        <>
          {viewMode === 'list' && (
            <div className="hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
                  <th className="w-16 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        aria-label="Select all visible rows"
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                      />
                      <ColumnVisibilityMenu
                        columns={[
                          { key: 'employee', label: 'Employee' },
                          { key: 'hire_date', label: 'Hire Date' },
                          { key: 'gender', label: 'Gender' },
                          { key: 'position', label: 'Position' },
                          { key: 'type', label: 'Type' },
                          { key: 'status', label: 'Status' },
                        ]}
                        visibleKeys={visibleCols}
                        onChange={setVisibleCols}
                      />
                    </div>
                  </th>
                  <th className="w-9 py-3.5 pl-0 pr-1">
                    <span className="sr-only">Favorite</span>
                  </th>
                  {showCol('employee') && <th className="px-4 py-3.5">Employee</th>}
                  {showCol('hire_date') && <th className="px-4 py-3.5">Hire Date</th>}
                  {showCol('gender') && <th className="px-4 py-3.5">Gender</th>}
                  {showCol('position') && <th className="px-4 py-3.5">Position</th>}
                  {showCol('type') && <th className="px-4 py-3.5">Type</th>}
                  {showCol('status') && <th className="px-4 py-3.5">Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {groupBy === 'none'
                  ? filteredAndSorted.map((emp) => renderEmployeeRow(emp))
                  : groupedEmployees.map((group) => {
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
                            group.items.map((emp) => renderEmployeeRow(emp))}
                        </Fragment>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </div>
          )}
          <div className={viewMode === 'kanban' ? 'space-y-6' : 'space-y-6 lg:hidden'}>
            {groupedEmployees.map((group) => (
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
                {group.items.map((emp) => renderEmployeeCard(emp))}
              </div>
            </div>
          ))}
          </div>
        </>
      )}
    </div>
  );
}

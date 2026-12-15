'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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

type SortField = 'name' | 'code' | 'hire_date' | 'position' | 'status';
type ColumnKey = 'hire_date' | 'gender' | 'position' | 'type' | 'status';

const COLUMN_LABELS: Record<ColumnKey, string> = {
  hire_date: 'Hire Date',
  gender: 'Gender',
  position: 'Position',
  type: 'Type',
  status: 'Status',
};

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
  const [statusFilter, setStatusFilter] = useState<'all' | EmployeeStatus>('all');
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [colMenuOpen, setColMenuOpen] = useState(false);

  const [sortField, setSortField] = useState<SortField>('hire_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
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
  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
    hire_date: true,
    gender: true,
    position: true,
    type: true,
    status: true,
  });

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

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
    setSortMenuOpen(false);
  }

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = employees.filter((emp) => {
      if (statusFilter !== 'all' && emp.status !== statusFilter) return false;
      if (!q) return true;
      return (
        emp.first_name.toLowerCase().includes(q) ||
        emp.last_name.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.employee_code.toLowerCase().includes(q) ||
        (emp.position ?? '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name':
          cmp = `${a.first_name} ${a.last_name}`.localeCompare(
            `${b.first_name} ${b.last_name}`
          );
          break;
        case 'code':
          cmp = a.employee_code.localeCompare(b.employee_code);
          break;
        case 'hire_date':
          cmp = a.hire_date.localeCompare(b.hire_date);
          break;
        case 'position':
          cmp = (a.position ?? '').localeCompare(b.position ?? '');
          break;
        case 'status':
          cmp = a.status.localeCompare(b.status);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [employees, search, statusFilter, sortField, sortDir]);

  const allVisibleSelected =
    filteredAndSorted.length > 0 &&
    filteredAndSorted.every((e) => selectedIds.has(e.id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredAndSorted.map((e) => e.id)));
    }
  }

  function toggleSelectRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    setError(null);
    const count = selectedIds.size;
    try {
      await Promise.all([...selectedIds].map((id) => employeeApi.remove(id)));
      setEmployees((prev) => prev.filter((e) => !selectedIds.has(e.id)));
      setSelectedIds(new Set());
      toast.success(
        'Employees deleted',
        `${count} ${count === 1 ? 'employee' : 'employees'} removed.`
      );
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to delete selected.';
      setError(message);
      toast.error('Bulk delete failed', message);
    }
  }

  function handleExportCsv() {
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

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      {/* Top Toolbar */}
      <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Left: Title + New Button */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <h1 className="shrink-0 text-xl font-bold text-slate-900 dark:text-[#F1F5F9]">
              Employees
            </h1>
            <Link
              href="/employee/new"
              className="flex h-9 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary/90"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" />
                <path d="M12 5v14" />
              </svg>
              New Employee
            </Link>
          </div>

          {/* Center: Search + Filter Dropdown */}
          <div className="relative w-full min-w-[220px] sm:w-[35%]">
            <div className="flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 transition-colors focus-within:border-primary focus-within:bg-white dark:border-white/[0.08] dark:bg-[#080F1F] dark:focus-within:border-[#22D3EE]/50">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-slate-400">
                <path d="m21 21-4.34-4.34" />
                <circle cx="11" cy="11" r="8" />
              </svg>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, code or position…"
                className="min-w-[140px] flex-1 bg-transparent py-0.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={() => setFilterMenuOpen((v) => !v)}
                title="Filter by status"
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                  statusFilter !== 'all'
                    ? 'bg-primary/10 text-primary dark:bg-[#06B6D4]/20 dark:text-[#22D3EE]'
                    : 'text-slate-500 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-white/10'
                }`}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z" />
                </svg>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </div>

            {filterMenuOpen && (
              <div className="absolute right-0 top-full z-30 mt-1.5 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setFilterMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                    statusFilter === 'all'
                      ? 'bg-primary/10 text-primary dark:text-[#22D3EE]'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                  }`}
                >
                  <span>All Statuses</span>
                  {statusFilter === 'all' && <span>✓</span>}
                </button>
                {STATUS_OPTIONS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st);
                      setFilterMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize ${
                      statusFilter === st
                        ? 'bg-primary/10 text-primary dark:text-[#22D3EE]'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                    }`}
                  >
                    <span>{st.replace(/_/g, ' ')}</span>
                    {statusFilter === st && <span>✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Export, Sort, View Switcher */}
          <div className="flex flex-1 items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredAndSorted.length === 0}
              className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.08] dark:text-[#F1F5F9] dark:hover:bg-white/5"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 15V3" />
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <path d="m7 10 5 5 5-5" />
              </svg>
              Export
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSortMenuOpen((v) => !v)}
                className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.08] dark:text-[#F1F5F9] dark:hover:bg-white/5"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m21 16-4 4-4-4" />
                  <path d="M17 20V4" />
                  <path d="m3 8 4-4 4 4" />
                  <path d="M7 4v16" />
                </svg>
                <span className="hidden max-w-[120px] truncate sm:inline">Sort by</span>
              </button>

              {sortMenuOpen && (
                <div className="absolute right-0 top-full z-30 mt-1.5 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
                  {(
                    [
                      ['name', 'Name'],
                      ['code', 'Employee Code'],
                      ['hire_date', 'Hire Date'],
                      ['position', 'Position'],
                      ['status', 'Status'],
                    ] as Array<[SortField, string]>
                  ).map(([field, label]) => (
                    <button
                      key={field}
                      type="button"
                      onClick={() => handleSort(field)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                        sortField === field
                          ? 'bg-primary/10 text-primary dark:text-[#22D3EE]'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                      }`}
                    >
                      <span>{label}</span>
                      {sortField === field && (
                        <span>{sortDir === 'asc' ? '↑' : '↓'}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div
              role="group"
              aria-label="Display record type"
              className="flex h-9 items-center gap-0.5 rounded-lg border border-slate-200 p-0.5 dark:border-white/[0.08]"
            >
              <button
                type="button"
                title="List view"
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-primary text-white'
                    : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600 dark:hover:bg-white/5'
                }`}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13" />
                </svg>
              </button>
              <button
                type="button"
                title="Card grid view"
                aria-label="Card grid view"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-primary text-white'
                    : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600 dark:hover:bg-white/5'
                }`}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="7" height="7" x="3" y="3" rx="1" />
                  <rect width="7" height="7" x="14" y="3" rx="1" />
                  <rect width="7" height="7" x="14" y="14" rx="1" />
                  <rect width="7" height="7" x="3" y="14" rx="1" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Summary KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <polyline points="16 11 18 13 22 9" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Active Staff
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {activeCount}
            </p>
          </div>
          <span className="ml-auto text-xs tabular-nums text-slate-400">
            {employees.length ? Math.round((activeCount / employees.length) * 100) : 0}%
          </span>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 6v6l4 2" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Leave & Probation
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {leaveOrProbationCount}
            </p>
          </div>
          <span className="ml-auto text-xs tabular-nums text-slate-400">
            {leaveOrProbationCount} records
          </span>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-[#06B6D4]/15 dark:text-[#22D3EE]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Directory
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {employees.length}
            </p>
          </div>
          <span className="ml-auto text-xs tabular-nums text-slate-400">
            {filteredAndSorted.length} shown
          </span>
        </div>
      </div>

      {/* Bulk Selection Bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5 text-xs dark:border-[#22D3EE]/30 dark:bg-[#111C35]">
          <span className="font-medium text-slate-800 dark:text-[#F1F5F9]">
            {selectedIds.size} employee{selectedIds.size > 1 ? 's' : ''} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-lg px-2.5 py-1 text-slate-600 hover:bg-white/60 dark:text-slate-300 dark:hover:bg-white/10"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={handleBulkDelete}
              className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white transition hover:bg-rose-500"
            >
              Delete Selected
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* List View or Card Grid View */}
      {viewMode === 'list' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-white/[0.08]">
                  <th className="w-10 py-3 pl-3 pr-2">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all visible rows"
                      className="h-3.5 w-3.5 cursor-pointer accent-primary"
                    />
                  </th>
                  <th className="w-9 py-3 pl-0 pr-1">
                    <span className="sr-only">Favorite</span>
                  </th>
                  <th className="select-none px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() => handleSort('name')}
                      className="inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-primary dark:hover:text-[#22D3EE]"
                    >
                      Employee
                    </button>
                  </th>
                  {visibleCols.hire_date && (
                    <th className="select-none px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() => handleSort('hire_date')}
                        className="inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-primary dark:hover:text-[#22D3EE]"
                      >
                        Hire Date
                      </button>
                    </th>
                  )}
                  {visibleCols.gender && (
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Gender
                    </th>
                  )}
                  {visibleCols.position && (
                    <th className="select-none px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() => handleSort('position')}
                        className="inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-primary dark:hover:text-[#22D3EE]"
                      >
                        Position
                      </button>
                    </th>
                  )}
                  {visibleCols.type && (
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Type
                    </th>
                  )}
                  {visibleCols.status && (
                    <th className="select-none px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() => handleSort('status')}
                        className="inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-primary dark:hover:text-[#22D3EE]"
                      >
                        Status
                      </button>
                    </th>
                  )}
                  <th className="relative w-12 px-3 py-3 text-right">
                    <button
                      type="button"
                      title="Show or hide columns"
                      aria-label="Show or hide columns"
                      onClick={() => setColMenuOpen((v) => !v)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect width="18" height="18" x="3" y="3" rx="2" />
                        <path d="M9 3v18M15 3v18" />
                      </svg>
                    </button>

                    {colMenuOpen && (
                      <div className="absolute right-3 top-full z-30 mt-1 w-40 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
                        {(Object.keys(COLUMN_LABELS) as ColumnKey[]).map((key) => (
                          <label
                            key={key}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                          >
                            <input
                              type="checkbox"
                              checked={visibleCols[key]}
                              onChange={() =>
                                setVisibleCols((prev) => ({
                                  ...prev,
                                  [key]: !prev[key],
                                }))
                              }
                              className="h-3.5 w-3.5 accent-primary"
                            />
                            <span>{COLUMN_LABELS[key]}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-xs text-slate-500">
                      Loading employees...
                    </td>
                  </tr>
                ) : filteredAndSorted.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-xs text-slate-500">
                      No employees found.
                    </td>
                  </tr>
                ) : (
                  filteredAndSorted.map((emp) => {
                    const isChecked = selectedIds.has(emp.id);
                    const isFav = favoriteIds.has(emp.id);
                    return (
                      <tr
                        key={emp.id}
                        onClick={() => router.push(`/employee/${emp.id}`)}
                        className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                      >
                        <td
                          className="w-10 py-3 pl-3 pr-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectRow(emp.id)}
                            aria-label={`Select ${emp.employee_code}`}
                            className="h-3.5 w-3.5 cursor-pointer accent-primary"
                          />
                        </td>
                        <td
                          className="w-9 py-3 pl-0 pr-1"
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
                        <td className="px-4 py-3">
                          <div className="min-w-0 max-w-[300px]">
                            <p className="truncate font-medium text-slate-900 dark:text-[#F1F5F9]">
                              {emp.first_name} {emp.last_name}
                            </p>
                            <p className="truncate text-xs tabular-nums text-slate-400">
                              {emp.employee_code} · {emp.email}
                            </p>
                          </div>
                        </td>
                        {visibleCols.hire_date && (
                          <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {formatDate(emp.hire_date)}
                          </td>
                        )}
                        {visibleCols.gender && (
                          <td className="px-4 py-3 text-xs capitalize text-slate-700 dark:text-slate-300">
                            {emp.gender || 'Other'}
                          </td>
                        )}
                        {visibleCols.position && (
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                            {emp.position || '—'}
                          </td>
                        )}
                        {visibleCols.type && (
                          <td className="whitespace-nowrap px-4 py-3 text-xs capitalize text-slate-500 dark:text-slate-400">
                            {emp.employment_type.replace(/_/g, ' ')}
                          </td>
                        )}
                        {visibleCols.status && (
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                                STATUS_BADGE[emp.status]
                              }`}
                            >
                              {emp.status.replace(/_/g, ' ')}
                            </span>
                          </td>
                        )}
                        <td className="w-12 px-3 py-3 text-right text-xs text-slate-400">
                          →
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredAndSorted.map((emp) => (
            <div
              key={emp.id}
              onClick={() => router.push(`/employee/${emp.id}`)}
              className="group flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition hover:border-primary/50 hover:shadow-md dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-[#22D3EE]/50"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-primary dark:text-[#22D3EE]">
                    {emp.employee_code}
                  </span>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                      STATUS_BADGE[emp.status]
                    }`}
                  >
                    {emp.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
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
          ))}
        </div>
      )}
    </div>
  );
}

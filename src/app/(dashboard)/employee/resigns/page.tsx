'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Select } from '@/components/ui/Select';
import {
  employeeApi,
  resignApi,
  resignStatusApi,
  resignTypeApi,
  type EmployeeResponse,
  type ResignResponse,
  type ResignStatusResponse,
  type ResignTypeResponse,
} from '@/services/employee';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const COLOR_BADGE_MAP: Record<string, string> = {
  amber:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  emerald:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  rose: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
  sky: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  slate:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-300',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function ResignPage() {
  const [resigns, setResigns] = useState<ResignResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [resignTypes, setResignTypes] = useState<ResignTypeResponse[]>([]);
  const [resignStatuses, setResignStatuses] = useState<ResignStatusResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [blacklistFilter, setBlacklistFilter] = useState<'all' | 'yes' | 'no'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'card'>('list');

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ResignResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [resignTypeId, setResignTypeId] = useState('');
  const [resignStatusId, setResignStatusId] = useState('');
  const [resignDate, setResignDate] = useState(todayIso);
  const [lastWorkingDay, setLastWorkingDay] = useState(todayIso);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [blacklist, setBlacklist] = useState(false);
  const [blacklistReason, setBlacklistReason] = useState('');
  const [handoverCompleted, setHandoverCompleted] = useState(false);
  const [exitInterviewCompleted, setExitInterviewCompleted] = useState(false);

  // Review Modal
  const [reviewing, setReviewing] = useState<ResignResponse | null>(null);
  const [reviewStatusId, setReviewStatusId] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewBlacklist, setReviewBlacklist] = useState(false);
  const [reviewBlacklistReason, setReviewBlacklistReason] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [resignRes, empRes, typeRes, statusRes] = await Promise.all([
        resignApi.list({ limit: 200 }),
        employeeApi.list({ limit: 500 }).catch(() => ({ data: [] })),
        resignTypeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        resignStatusApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      ]);
      setResigns(resignRes.data ?? []);
      setEmployees(empRes.data ?? []);
      setResignTypes(typeRes.data ?? []);
      setResignStatuses(statusRes.data ?? []);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load resignations.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const defaultStatusId = useMemo(
    () =>
      resignStatuses.find((s) => s.is_default && s.is_active)?.id ??
      resignStatuses.find((s) => s.is_active)?.id ??
      '',
    [resignStatuses],
  );

  const filteredResigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resigns.filter((r) => {
      if (typeFilter && r.resign_type_id !== typeFilter) return false;
      if (statusFilter && r.resign_status_id !== statusFilter) return false;
      if (blacklistFilter === 'yes' && !r.blacklist) return false;
      if (blacklistFilter === 'no' && r.blacklist) return false;
      if (!q) return true;
      const empName = r.employee
        ? `${r.employee.first_name} ${r.employee.last_name}`.toLowerCase()
        : '';
      const empCode = r.employee?.employee_code?.toLowerCase() ?? '';
      return (
        empName.includes(q) ||
        empCode.includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        (r.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [resigns, search, typeFilter, statusFilter, blacklistFilter]);

  const stats = useMemo(() => {
    const total = resigns.length;
    const blacklisted = resigns.filter((r) => r.blacklist).length;
    const handover = resigns.filter((r) => r.handover_completed).length;
    const exitDone = resigns.filter((r) => r.exit_interview_completed).length;
    return { total, blacklisted, handover, exitDone };
  }, [resigns]);

  function openCreateModal() {
    setEditing(null);
    setEmployeeId('');
    setResignTypeId(resignTypes.find((t) => t.is_active)?.id ?? '');
    setResignStatusId(defaultStatusId);
    setResignDate(todayIso());
    setLastWorkingDay(todayIso());
    setReason('');
    setNotes('');
    setBlacklist(false);
    setBlacklistReason('');
    setHandoverCompleted(false);
    setExitInterviewCompleted(false);
    setFormOpen(true);
  }

  function openEditModal(item: ResignResponse) {
    setEditing(item);
    setEmployeeId(item.employee_id);
    setResignTypeId(item.resign_type_id ?? '');
    setResignStatusId(item.resign_status_id ?? '');
    setResignDate(item.resign_date);
    setLastWorkingDay(item.last_working_day);
    setReason(item.reason);
    setNotes(item.notes ?? '');
    setBlacklist(item.blacklist);
    setBlacklistReason(item.blacklist_reason ?? '');
    setHandoverCompleted(item.handover_completed);
    setExitInterviewCompleted(item.exit_interview_completed);
    setFormOpen(true);
  }

  function openReviewModal(item: ResignResponse) {
    setReviewing(item);
    setReviewStatusId(item.resign_status_id ?? defaultStatusId);
    setReviewNote(item.review_note ?? '');
    setReviewBlacklist(item.blacklist);
    setReviewBlacklistReason(item.blacklist_reason ?? '');
  }

  async function handleSaveForm(e: FormEvent) {
    e.preventDefault();
    if (!editing && !employeeId) {
      toast.error('Employee required', 'Please select an employee.');
      return;
    }
    if (reason.trim().length < 2) {
      toast.error('Reason required', 'Reason must be at least 2 characters.');
      return;
    }
    if (lastWorkingDay < resignDate) {
      toast.error(
        'Invalid dates',
        'Last working day cannot be earlier than resign date.',
      );
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const res = await resignApi.update(editing.id, {
          resign_type_id: resignTypeId || null,
          resign_status_id: resignStatusId || null,
          resign_date: resignDate,
          last_working_day: lastWorkingDay,
          reason: reason.trim(),
          notes: notes.trim() || null,
          blacklist,
          blacklist_reason: blacklist ? blacklistReason.trim() || null : null,
          handover_completed: handoverCompleted,
          exit_interview_completed: exitInterviewCompleted,
        });
        setResigns((prev) =>
          prev.map((x) => (x.id === editing.id ? res.data : x)),
        );
        toast.success('Resignation updated', 'Record saved.');
      } else {
        const res = await resignApi.create({
          employee_id: employeeId,
          resign_type_id: resignTypeId || null,
          resign_status_id: resignStatusId || null,
          resign_date: resignDate,
          last_working_day: lastWorkingDay,
          reason: reason.trim(),
          notes: notes.trim() || null,
          blacklist,
          blacklist_reason: blacklist ? blacklistReason.trim() || null : null,
          handover_completed: handoverCompleted,
          exit_interview_completed: exitInterviewCompleted,
        });
        setResigns((prev) => [res.data, ...prev]);
        toast.success('Resignation created', 'Record added.');
      }
      setFormOpen(false);
    } catch (err) {
      toast.error(
        editing ? 'Update failed' : 'Create failed',
        err instanceof ApiError ? err.message : 'Unable to save resignation.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveReview(e: FormEvent) {
    e.preventDefault();
    if (!reviewing) return;
    if (!reviewStatusId) {
      toast.error('Status required', 'Please choose a resignation status.');
      return;
    }
    setReviewSaving(true);
    try {
      const res = await resignApi.review(reviewing.id, {
        resign_status_id: reviewStatusId,
        review_note: reviewNote.trim() || null,
        blacklist: reviewBlacklist,
        blacklist_reason: reviewBlacklist
          ? reviewBlacklistReason.trim() || null
          : null,
      });
      setResigns((prev) =>
        prev.map((x) => (x.id === reviewing.id ? res.data : x)),
      );
      toast.success('Resignation reviewed', 'Status updated.');
      setReviewing(null);
    } catch (err) {
      toast.error(
        'Review failed',
        err instanceof ApiError ? err.message : 'Unable to review resignation.',
      );
    } finally {
      setReviewSaving(false);
    }
  }

  async function handleDelete(item: ResignResponse) {
    setBusyId(item.id);
    try {
      await resignApi.remove(item.id);
      setResigns((prev) => prev.filter((x) => x.id !== item.id));
      toast.success('Resignation deleted', 'Record removed.');
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete record.',
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="w-full space-y-5">
      {/* Top Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Resignations
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Track employee separations, notice periods, exit checklists, and blacklist status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/employee/settings"
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
          >
            Settings
          </Link>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + New Resignation
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Total Records
          </div>
          {loading ? (
            <div className="mt-2 h-7 w-12 animate-pulse rounded-md bg-slate-200/80 dark:bg-white/[0.08]" />
          ) : (
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {stats.total}
            </div>
          )}
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Blacklisted
          </div>
          {loading ? (
            <div className="mt-2 h-7 w-12 animate-pulse rounded-md bg-slate-200/80 dark:bg-white/[0.08]" />
          ) : (
            <div className="mt-1 text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {stats.blacklisted}
            </div>
          )}
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Handover Done
          </div>
          {loading ? (
            <div className="mt-2 h-7 w-12 animate-pulse rounded-md bg-slate-200/80 dark:bg-white/[0.08]" />
          ) : (
            <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {stats.handover}
            </div>
          )}
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Exit Interview
          </div>
          {loading ? (
            <div className="mt-2 h-7 w-12 animate-pulse rounded-md bg-slate-200/80 dark:bg-white/[0.08]" />
          ) : (
            <div className="mt-1 text-2xl font-bold tabular-nums text-primary dark:text-[#22D3EE]">
              {stats.exitDone}
            </div>
          )}
        </div>
      </div>

      {/* Filters & View Toggle */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee, code, or reason..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none sm:w-64 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />

          <div className="w-44">
            <Select
              ariaLabel="Filter by resign type"
              size="sm"
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: '', label: 'All Types' },
                ...resignTypes.map((t) => ({ value: t.id, label: t.name })),
              ]}
            />
          </div>

          <div className="w-44">
            <Select
              ariaLabel="Filter by resign status"
              size="sm"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: '', label: 'All Statuses' },
                ...resignStatuses.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          </div>

          <div className="w-40">
            <Select
              ariaLabel="Filter by blacklist"
              size="sm"
              value={blacklistFilter}
              onChange={(v) => setBlacklistFilter(v as 'all' | 'yes' | 'no')}
              options={[
                { value: 'all', label: 'All Blacklist' },
                { value: 'yes', label: 'Blacklisted Only' },
                { value: 'no', label: 'Not Blacklisted' },
              ]}
            />
          </div>
        </div>

        <div className="inline-flex h-9 items-center self-end overflow-hidden rounded-xl border border-slate-200 bg-white p-0.5 dark:border-white/[0.1] dark:bg-[#080F1F]">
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
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
            aria-label="Card view"
            onClick={() => setViewMode('card')}
            className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
              viewMode === 'card'
                ? 'bg-primary text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
            </svg>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* List / Table (Desktop) + Card View (Mobile or Card Mode) */}
      {loading ? (
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-14 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.05]"
            />
          ))}
        </div>
      ) : filteredResigns.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-500 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          No resignation records found.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          {viewMode === 'list' && (
            <div className="hidden overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-xs md:block dark:border-cyan-500/15 dark:bg-[#111C35]">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Employee</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Resign / Last Day</th>
                    <th className="px-4 py-3 font-medium">Checklist</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Blacklist</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {filteredResigns.map((item) => {
                    const empName = item.employee
                      ? `${item.employee.first_name} ${item.employee.last_name}`
                      : item.employee_id;
                    const statusColor =
                      COLOR_BADGE_MAP[item.resign_status?.color ?? ''] ??
                      COLOR_BADGE_MAP.slate;
                    return (
                      <tr
                        key={item.id}
                        className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                            {empName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {item.employee?.employee_code ?? '—'}
                            {item.employee?.position ? ` · ${item.employee.position}` : ''}
                          </div>
                          <div className="mt-0.5 max-w-xs truncate text-xs text-slate-400">
                            {item.reason}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                          {item.resign_type?.name ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums">
                          <div className="text-slate-700 dark:text-slate-200">
                            {formatDate(item.resign_date)}
                          </div>
                          <div className="text-slate-400">
                            Last: {formatDate(item.last_working_day)}
                            {item.notice_period_days !== null
                              ? ` (${item.notice_period_days}d)`
                              : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                item.handover_completed
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                              }`}
                            >
                              Handover
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                item.exit_interview_completed
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                              }`}
                            >
                              Exit
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusColor}`}
                          >
                            {item.resign_status?.name ?? 'Unassigned'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {item.blacklist ? (
                            <span
                              title={item.blacklist_reason ?? undefined}
                              className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                            >
                              Blacklisted
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">No</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openReviewModal(item)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-primary/40 hover:text-primary dark:border-white/[0.1] dark:text-slate-200"
                            >
                              Review
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-primary/40 hover:text-primary dark:border-white/[0.1] dark:text-slate-200"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleDelete(item)}
                              className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:text-rose-300"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Card View (Always on mobile, or when Card view selected on desktop) */}
          <div
            className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${
              viewMode === 'list' ? 'md:hidden' : ''
            }`}
          >
            {filteredResigns.map((item) => {
              const empName = item.employee
                ? `${item.employee.first_name} ${item.employee.last_name}`
                : item.employee_id;
              const statusColor =
                COLOR_BADGE_MAP[item.resign_status?.color ?? ''] ??
                COLOR_BADGE_MAP.slate;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                          {empName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {item.employee?.employee_code ?? '—'}
                          {item.resign_type ? ` · ${item.resign_type.name}` : ''}
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusColor}`}
                      >
                        {item.resign_status?.name ?? 'Unassigned'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {item.reason}
                    </p>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-[#080F1F]/60">
                      <div>
                        <div className="text-[10px] uppercase text-slate-400">
                          Resign Date
                        </div>
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {formatDate(item.resign_date)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-slate-400">
                          Last Day
                        </div>
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {formatDate(item.last_working_day)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.blacklist && (
                        <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                          Blacklisted
                        </span>
                      )}
                      {item.handover_completed && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          Handover Done
                        </span>
                      )}
                      {item.exit_interview_completed && (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                          Exit Interview
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => openReviewModal(item)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-white/[0.1] dark:text-slate-200"
                    >
                      Review
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-white/[0.1] dark:text-slate-200"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleDelete(item)}
                      className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 dark:border-rose-500/30 dark:text-rose-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Create / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveForm}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/[0.08]">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {editing ? 'Edit Resignation' : 'New Resignation'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {!editing && (
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Employee *
                  </label>
                  <Select
                    ariaLabel="Employee"
                    value={employeeId}
                    onChange={setEmployeeId}
                    options={[
                      { value: '', label: 'Select employee...' },
                      ...employees.map((emp) => ({
                        value: emp.id,
                        label: `${emp.employee_code} — ${emp.first_name} ${emp.last_name}`,
                      })),
                    ]}
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Resign Type
                </label>
                <Select
                  ariaLabel="Resign Type"
                  value={resignTypeId}
                  onChange={setResignTypeId}
                  options={[
                    { value: '', label: 'None' },
                    ...resignTypes.map((t) => ({ value: t.id, label: t.name })),
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Status
                </label>
                <Select
                  ariaLabel="Status"
                  value={resignStatusId}
                  onChange={setResignStatusId}
                  options={[
                    { value: '', label: 'None' },
                    ...resignStatuses.map((s) => ({ value: s.id, label: s.name })),
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Resign Date *
                </label>
                <input
                  type="date"
                  value={resignDate}
                  onChange={(e) => setResignDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Last Working Day *
                </label>
                <input
                  type="date"
                  value={lastWorkingDay}
                  onChange={(e) => setLastWorkingDay(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Reason *
                </label>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for resignation..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Internal remarks (optional)..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex items-center gap-6 sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={handoverCompleted}
                    onChange={(e) => setHandoverCompleted(e.target.checked)}
                  />
                  <span>Handover Completed</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={exitInterviewCompleted}
                    onChange={(e) => setExitInterviewCompleted(e.target.checked)}
                  />
                  <span>Exit Interview Completed</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  <input
                    type="checkbox"
                    checked={blacklist}
                    onChange={(e) => setBlacklist(e.target.checked)}
                  />
                  <span>Blacklist</span>
                </label>
              </div>

              {blacklist && (
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-rose-600 dark:text-rose-400">
                    Blacklist Reason
                  </label>
                  <input
                    type="text"
                    value={blacklistReason}
                    onChange={(e) => setBlacklistReason(e.target.value)}
                    placeholder="Reason for blacklisting..."
                    className={INPUT_CLASS}
                  />
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="h-9 rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-700 dark:border-white/[0.1] dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Review Modal */}
      {reviewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveReview}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/[0.08]">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Review Resignation
              </h2>
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Status *
                </label>
                <Select
                  ariaLabel="Review Status"
                  value={reviewStatusId}
                  onChange={setReviewStatusId}
                  options={[
                    { value: '', label: 'Select status...' },
                    ...resignStatuses.map((s) => ({ value: s.id, label: s.name })),
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Review Note
                </label>
                <textarea
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Approval or rejection remarks..."
                  className={INPUT_CLASS}
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                <input
                  type="checkbox"
                  checked={reviewBlacklist}
                  onChange={(e) => setReviewBlacklist(e.target.checked)}
                />
                <span>Mark as Blacklisted</span>
              </label>

              {reviewBlacklist && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-rose-600 dark:text-rose-400">
                    Blacklist Reason
                  </label>
                  <input
                    type="text"
                    value={reviewBlacklistReason}
                    onChange={(e) => setReviewBlacklistReason(e.target.value)}
                    placeholder="Reason for blacklisting..."
                    className={INPUT_CLASS}
                  />
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="h-9 rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-700 dark:border-white/[0.1] dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reviewSaving}
                className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-white disabled:opacity-60"
              >
                {reviewSaving ? 'Saving...' : 'Submit Review'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

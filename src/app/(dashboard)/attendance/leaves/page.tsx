'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Select } from '@/components/ui/Select';
import {
  leaveRequestApi,
  leaveTypeApi,
  type HalfDayPeriod,
  type LeaveRequestCreateRequest,
  type LeaveRequestResponse,
  type LeaveStatus,
  type LeaveTypeResponse,
} from '@/services/attendance';
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const STATUS_BADGE: Record<LeaveStatus, string> = {
  pending:
    'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  approved:
    'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  rejected:
    'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  cancelled:
    'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-white/[0.08] dark:text-slate-300 dark:border-white/[0.1]',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

function todayStr(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export default function LeaveRequestsPage() {
  const [requests, setRequests] = useState<LeaveRequestResponse[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LeaveStatus>('all');
  const [typeFilter, setTypeFilter] = useState('all');

  // Create / Edit Leave Request modal
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<LeaveRequestResponse | null>(null);
  const [saving, setSaving] = useState(false);

  const [employeeId, setEmployeeId] = useState('');
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfDayPeriod, setHalfDayPeriod] = useState<HalfDayPeriod>('morning');
  const [reason, setReason] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    employeeId?: string;
    leaveTypeId?: string;
    startDate?: string;
    endDate?: string;
    attachmentUrl?: string;
  }>({});

  // Review modal (Approve / Reject)
  const [reviewTarget, setReviewTarget] = useState<{
    item: LeaveRequestResponse;
    decision: 'approved' | 'rejected';
  } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const fetchData = useCallback(async () => {
    const [reqRes, typesRes, empRes] = await Promise.all([
      leaveRequestApi.list({
        limit: 200,
        status: statusFilter === 'all' ? undefined : statusFilter,
        leave_type_id: typeFilter === 'all' ? undefined : typeFilter,
      }),
      leaveTypeApi.list({ limit: 100 }).catch(() => ({ data: [] })),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);
    return {
      requests: reqRes.data ?? [],
      leaveTypes: typesRes.data ?? [],
      employees: empRes.data ?? [],
    };
  }, [statusFilter, typeFilter]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchData();
      setRequests(data.requests);
      setLeaveTypes(data.leaveTypes);
      setEmployees(data.employees);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load leave requests.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  useEffect(() => {
    let active = true;
    fetchData()
      .then((data) => {
        if (!active) return;
        setRequests(data.requests);
        setLeaveTypes(data.leaveTypes);
        setEmployees(data.employees);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load leave requests.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, EmployeeResponse>();
    for (const emp of employees) map.set(emp.id, emp);
    return map;
  }, [employees]);

  const selectedLeaveType = useMemo(
    () => leaveTypes.find((t) => t.id === leaveTypeId) ?? null,
    [leaveTypes, leaveTypeId]
  );

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter((req) => {
      const emp = employeeMap.get(req.employee_id);
      const empName = emp ? `${emp.first_name} ${emp.last_name}`.toLowerCase() : '';
      const empCode = (emp?.employee_code ?? '').toLowerCase();
      return (
        empName.includes(q) ||
        empCode.includes(q) ||
        (req.leave_type?.name ?? '').toLowerCase().includes(q) ||
        (req.reason ?? '').toLowerCase().includes(q)
      );
    });
  }, [requests, search, employeeMap]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    for (const r of requests) {
      if (r.status === 'pending') pending += 1;
      if (r.status === 'approved') approved += 1;
    }
    return { total: requests.length, pending, approved };
  }, [requests]);

  function openCreate() {
    const today = todayStr();
    setEditing(null);
    setEmployeeId(employees[0]?.id ?? '');
    setLeaveTypeId(leaveTypes[0]?.id ?? '');
    setStartDate(today);
    setEndDate(today);
    setIsHalfDay(false);
    setHalfDayPeriod('morning');
    setReason('');
    setAttachmentUrl('');
    setFieldErrors({});
    setShowModal(true);
  }

  function openEdit(req: LeaveRequestResponse) {
    setEditing(req);
    setEmployeeId(req.employee_id);
    setLeaveTypeId(req.leave_type_id);
    setStartDate(req.start_date);
    setEndDate(req.end_date);
    setIsHalfDay(req.is_half_day);
    setHalfDayPeriod(req.half_day_period ?? 'morning');
    setReason(req.reason ?? '');
    setAttachmentUrl(req.attachment_url ?? '');
    setFieldErrors({});
    setShowModal(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (!employeeId) errs.employeeId = 'Required';
    if (!leaveTypeId) errs.leaveTypeId = 'Required';
    if (!startDate) errs.startDate = 'Required';
    if (!endDate) {
      errs.endDate = 'Required';
    } else if (startDate && endDate < startDate) {
      errs.endDate = 'Must be on or after start date';
    }
    if (selectedLeaveType?.requires_attachment && !attachmentUrl.trim()) {
      errs.attachmentUrl = 'Required for this leave type';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    const effectiveEnd = isHalfDay ? startDate : endDate;
    try {
      if (editing) {
        await leaveRequestApi.update(editing.id, {
          leave_type_id: leaveTypeId,
          start_date: startDate,
          end_date: effectiveEnd,
          is_half_day: isHalfDay,
          half_day_period: isHalfDay ? halfDayPeriod : null,
          reason: reason.trim() || null,
          attachment_url: attachmentUrl.trim() || null,
        });
        toast.success('Leave request updated');
      } else {
        const payload: LeaveRequestCreateRequest = {
          employee_id: employeeId,
          leave_type_id: leaveTypeId,
          start_date: startDate,
          end_date: effectiveEnd,
          is_half_day: isHalfDay,
          half_day_period: isHalfDay ? halfDayPeriod : null,
          reason: reason.trim() || null,
          attachment_url: attachmentUrl.trim() || null,
        };
        await leaveRequestApi.create(payload);
        toast.success('Leave request submitted');
      }
      setShowModal(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save leave request.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    setReviewing(true);
    try {
      await leaveRequestApi.review(reviewTarget.item.id, {
        status: reviewTarget.decision,
        review_note: reviewNote.trim() || null,
      });
      toast.success(
        reviewTarget.decision === 'approved' ? 'Leave approved' : 'Leave rejected'
      );
      setReviewTarget(null);
      setReviewNote('');
      await reload();
    } catch (err) {
      toast.error(
        'Review failed',
        err instanceof ApiError ? err.message : 'Unable to review leave request.'
      );
    } finally {
      setReviewing(false);
    }
  }

  async function handleCancel(item: LeaveRequestResponse) {
    try {
      await leaveRequestApi.cancel(item.id);
      toast.success('Leave request cancelled');
      await reload();
    } catch (err) {
      toast.error(
        'Cancel failed',
        err instanceof ApiError ? err.message : 'Unable to cancel leave request.'
      );
    }
  }

  async function handleDelete(item: LeaveRequestResponse) {
    try {
      await leaveRequestApi.remove(item.id);
      toast.success('Leave request deleted');
      await reload();
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete leave request.'
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Leave Requests
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Submit leave requests, configure leave types, and approve or reject employee leave.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
        >
          + Request Leave
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Requests
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {counts.total}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Review
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {counts.pending}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Approved
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {counts.approved}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Leave Types
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary dark:text-[#22D3EE]">
            {leaveTypes.length}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by employee, leave type, or reason..."
          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />
        <div className="w-44">
          <Select
            ariaLabel="Filter by status"
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as 'all' | LeaveStatus)}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'approved', label: 'Approved' },
              { value: 'rejected', label: 'Rejected' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </div>
        <div className="w-48">
          <Select
            ariaLabel="Filter by leave type"
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'all', label: 'All leave types' },
              ...leaveTypes.map((t) => ({ value: t.id, label: t.name })),
            ]}
          />
        </div>
      </div>

      {/* Leave Requests Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm dark:divide-white/[0.08]">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#080F1F]/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Employee</th>
                <th className="px-5 py-3.5">Leave Type</th>
                <th className="px-5 py-3.5">Dates</th>
                <th className="px-5 py-3.5">Days</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Loading leave requests...
                  </td>
                </tr>
              ) : filteredRequests.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No leave requests found. Click &quot;+ Request Leave&quot; to submit one.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => {
                  const emp = employeeMap.get(req.employee_id);
                  return (
                    <tr
                      key={req.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                          {emp
                            ? `${emp.first_name} ${emp.last_name}`
                            : req.employee_id.slice(0, 8)}
                        </div>
                        {emp?.employee_code && (
                          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                            {emp.employee_code}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {req.leave_type?.name ?? '—'}
                        </div>
                        {req.reason && (
                          <div className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                            {req.reason}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        <div className="font-mono">
                          {req.start_date === req.end_date
                            ? req.start_date
                            : `${req.start_date} → ${req.end_date}`}
                        </div>
                        {req.is_half_day && (
                          <span className="mt-0.5 inline-block rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium capitalize text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                            Half day ({req.half_day_period})
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {req.total_days}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[req.status]}`}
                        >
                          {req.status}
                        </span>
                        {req.review_note && (
                          <div className="mt-0.5 max-w-[160px] truncate text-[10px] text-slate-500 dark:text-slate-400">
                            {req.review_note}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {req.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewNote('');
                                  setReviewTarget({ item: req, decision: 'approved' });
                                }}
                                className="rounded-lg border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewNote('');
                                  setReviewTarget({ item: req, decision: 'rejected' });
                                }}
                                className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(req)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.06]"
                              >
                                Edit
                              </button>
                            </>
                          )}
                          {(req.status === 'pending' || req.status === 'approved') && (
                            <button
                              type="button"
                              onClick={() => handleCancel(req)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.06]"
                            >
                              Cancel
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(req)}
                            className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Leave Request Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowModal(false)}
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {editing ? 'Edit Leave Request' : 'Request Leave'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Fields marked with * are required.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Submit Request'}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.employeeId
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Employee *
                  {fieldErrors.employeeId && (
                    <span className="ml-1.5 font-normal">({fieldErrors.employeeId})</span>
                  )}
                </label>
                <Select
                  ariaLabel="Employee"
                  disabled={Boolean(editing)}
                  value={employeeId}
                  onChange={(val) => {
                    setEmployeeId(val);
                    if (fieldErrors.employeeId) {
                      setFieldErrors((p) => ({ ...p, employeeId: undefined }));
                    }
                  }}
                  placeholder="Select employee"
                  options={employees.map((emp) => ({
                    value: emp.id,
                    label: `${emp.first_name} ${emp.last_name}${emp.employee_code ? ` (${emp.employee_code})` : ''}`,
                  }))}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.leaveTypeId
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Leave Type *
                  {fieldErrors.leaveTypeId && (
                    <span className="ml-1.5 font-normal">({fieldErrors.leaveTypeId})</span>
                  )}
                </label>
                <Select
                  ariaLabel="Leave Type"
                  value={leaveTypeId}
                  onChange={(val) => {
                    setLeaveTypeId(val);
                    if (fieldErrors.leaveTypeId) {
                      setFieldErrors((p) => ({ ...p, leaveTypeId: undefined }));
                    }
                  }}
                  placeholder="Select leave type"
                  options={leaveTypes.map((t) => ({
                    value: t.id,
                    label: `${t.name}${t.default_days_per_year > 0 ? ` (${t.default_days_per_year}d/yr)` : ''}`,
                  }))}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.startDate
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Start Date *
                  {fieldErrors.startDate && (
                    <span className="ml-1.5 font-normal">({fieldErrors.startDate})</span>
                  )}
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStartDate(val);
                    if (isHalfDay || endDate < val) setEndDate(val);
                    if (fieldErrors.startDate) {
                      setFieldErrors((p) => ({ ...p, startDate: undefined }));
                    }
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.endDate
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  End Date *
                  {fieldErrors.endDate && (
                    <span className="ml-1.5 font-normal">({fieldErrors.endDate})</span>
                  )}
                </label>
                <input
                  type="date"
                  value={isHalfDay ? startDate : endDate}
                  disabled={isHalfDay}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    if (fieldErrors.endDate) {
                      setFieldErrors((p) => ({ ...p, endDate: undefined }));
                    }
                  }}
                  className={`${INPUT_CLASS} disabled:opacity-60`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isHalfDay}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIsHalfDay(checked);
                      if (checked) setEndDate(startDate);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Half-day leave
                </label>

                {isHalfDay && (
                  <div className="w-40">
                    <Select
                      ariaLabel="Half-day period"
                      size="sm"
                      value={halfDayPeriod}
                      onChange={(val) => setHalfDayPeriod(val as HalfDayPeriod)}
                      options={[
                        { value: 'morning', label: 'Morning' },
                        { value: 'afternoon', label: 'Afternoon' },
                      ]}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Reason
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional reason for leave..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.attachmentUrl
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Attachment URL{selectedLeaveType?.requires_attachment ? ' *' : ''}
                  {fieldErrors.attachmentUrl && (
                    <span className="ml-1.5 font-normal">
                      ({fieldErrors.attachmentUrl})
                    </span>
                  )}
                </label>
                <input
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => {
                    setAttachmentUrl(e.target.value);
                    if (fieldErrors.attachmentUrl) {
                      setFieldErrors((p) => ({ ...p, attachmentUrl: undefined }));
                    }
                  }}
                  placeholder="https://... (optional unless required by leave type)"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Review Modal (Approve / Reject) */}
      {reviewTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setReviewTarget(null)}
        >
          <form
            onSubmit={handleReviewSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/[0.08]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {reviewTarget.decision === 'approved'
                  ? 'Approve Leave Request'
                  : 'Reject Leave Request'}
              </h2>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.06]"
              >
                Close
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Review Note (optional)
              </label>
              <input
                type="text"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Add approval or rejection note..."
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reviewing}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-60 ${
                  reviewTarget.decision === 'approved'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {reviewing
                  ? 'Submitting...'
                  : reviewTarget.decision === 'approved'
                    ? 'Confirm Approve'
                    : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

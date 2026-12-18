'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Select } from '@/components/ui/Select';
import {
  leaveRequestApi,
  leaveTypeApi,
  type HalfDayPeriod,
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

export default function EditLeaveRequestPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const leaveRequestId = params?.id;

  const [item, setItem] = useState<LeaveRequestResponse | null>(null);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reviewDecision, setReviewDecision] = useState<'approved' | 'rejected' | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfDayPeriod, setHalfDayPeriod] = useState<HalfDayPeriod>('morning');
  const [reason, setReason] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    leaveTypeId?: string;
    startDate?: string;
    endDate?: string;
    attachmentUrl?: string;
  }>({});

  useEffect(() => {
    if (!leaveRequestId) return;
    let active = true;
    setLoading(true);
    Promise.all([
      leaveRequestApi.getById(leaveRequestId),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      leaveTypeApi.list({ limit: 100 }).catch(() => ({ data: [] })),
    ])
      .then(([reqRes, empRes, typeRes]) => {
        if (!active) return;
        const data = reqRes.data;
        setItem(data);
        setEmployees(empRes.data ?? []);
        setLeaveTypes(typeRes.data ?? []);
        if (data) {
          setLeaveTypeId(data.leave_type_id);
          setStartDate(data.start_date);
          setEndDate(data.end_date);
          setIsHalfDay(data.is_half_day);
          setHalfDayPeriod(data.half_day_period ?? 'morning');
          setReason(data.reason ?? '');
          setAttachmentUrl(data.attachment_url ?? '');
        }
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load leave request.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [leaveRequestId]);

  const employee = useMemo(
    () => employees.find((e) => e.id === item?.employee_id) ?? null,
    [employees, item]
  );

  const selectedLeaveType = useMemo(
    () => leaveTypes.find((t) => t.id === leaveTypeId) ?? null,
    [leaveTypes, leaveTypeId]
  );

  const isPending = item?.status === 'pending';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!item || !isPending) return;

    const errs: typeof fieldErrors = {};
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
      await leaveRequestApi.update(item.id, {
        leave_type_id: leaveTypeId,
        start_date: startDate,
        end_date: effectiveEnd,
        is_half_day: isHalfDay,
        half_day_period: isHalfDay ? halfDayPeriod : null,
        reason: reason.trim() || null,
        attachment_url: attachmentUrl.trim() || null,
      });
      toast.success('Leave request updated');
      router.push('/attendance/leaves');
      router.refresh();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to update leave request.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmReview() {
    if (!item || !reviewDecision) return;
    setReviewing(true);
    try {
      const res = await leaveRequestApi.review(item.id, {
        status: reviewDecision,
        review_note: reviewNote.trim() || null,
      });
      if (res.data) setItem(res.data);
      toast.success(
        reviewDecision === 'approved' ? 'Leave approved' : 'Leave rejected'
      );
      setReviewDecision(null);
      setReviewNote('');
      router.refresh();
    } catch (err) {
      toast.error(
        'Review failed',
        err instanceof ApiError ? err.message : 'Unable to review leave request.'
      );
    } finally {
      setReviewing(false);
    }
  }

  async function handleCancelRequest() {
    if (!item) return;
    setCancelling(true);
    try {
      const res = await leaveRequestApi.cancel(item.id);
      if (res.data) setItem(res.data);
      toast.success('Leave request cancelled');
      router.refresh();
    } catch (err) {
      toast.error(
        'Cancel failed',
        err instanceof ApiError ? err.message : 'Unable to cancel leave request.'
      );
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
            <Link
              href="/attendance/leaves"
              className="transition hover:text-primary dark:hover:text-[#22D3EE]"
            >
              Leave Requests
            </Link>
            <span>/</span>
            <span className="text-primary dark:text-[#22D3EE]">
              {isPending ? 'Edit Leave Request' : 'Leave Request Detail'}
            </span>
          </div>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            {employee
              ? `${employee.first_name} ${employee.last_name}${employee.employee_code ? ` (${employee.employee_code})` : ''}`
              : 'Leave Request'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isPending
              ? 'Update leave dates, type, or reason while pending.'
              : 'Reviewed or cancelled leave requests are read-only.'}
          </p>
        </div>

        {item && (
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${STATUS_BADGE[item.status]}`}
          >
            {item.status}
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading leave request...
        </div>
      ) : (
        item && (
          <>
            {/* Approval Workflow Stepper + Actions */}
            <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Approval Workflow
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Track submission, manager review, and final decision.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isPending && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewNote('');
                          setReviewDecision('approved');
                        }}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewNote('');
                          setReviewDecision('rejected');
                        }}
                        className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {(item.status === 'pending' || item.status === 'approved') && (
                    <button
                      type="button"
                      disabled={cancelling}
                      onClick={handleCancelRequest}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-slate-200"
                    >
                      {cancelling ? 'Cancelling...' : 'Cancel Request'}
                    </button>
                  )}
                </div>
              </div>

              {/* Horizontal Stepper Flow */}
              <div className="relative grid grid-cols-3 gap-2 pt-2">
                {/* Connector Line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[16.66%] right-[16.66%] top-[26px] h-[2px] bg-slate-200 dark:bg-white/[0.1]"
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-[16.66%] top-[26px] h-[2px] transition-all ${
                    item.status === 'pending'
                      ? 'w-[33.33%] bg-emerald-500'
                      : item.status === 'rejected'
                        ? 'w-[66.66%] bg-rose-500'
                        : item.status === 'cancelled'
                          ? 'w-[66.66%] bg-slate-400'
                          : 'w-[66.66%] bg-emerald-500'
                  }`}
                />

                {[
                  {
                    num: '01',
                    title: 'Submitted',
                    subtitle: new Date(item.created_at).toLocaleDateString(),
                    state: 'done' as const,
                  },
                  {
                    num: '02',
                    title: 'Manager Review',
                    subtitle:
                      item.status === 'pending'
                        ? 'Awaiting approval'
                        : item.status === 'cancelled'
                          ? 'Cancelled'
                          : item.reviewed_at
                            ? new Date(item.reviewed_at).toLocaleDateString()
                            : 'Reviewed',
                    state:
                      item.status === 'pending'
                        ? ('active' as const)
                        : item.status === 'cancelled'
                          ? ('muted' as const)
                          : ('done' as const),
                  },
                  {
                    num: '03',
                    title:
                      item.status === 'approved'
                        ? 'Approved'
                        : item.status === 'rejected'
                          ? 'Rejected'
                          : item.status === 'cancelled'
                            ? 'Cancelled'
                            : 'Decision',
                    subtitle:
                      item.review_note ||
                      (item.status === 'pending' ? 'Pending decision' : 'Completed'),
                    state:
                      item.status === 'approved'
                        ? ('done' as const)
                        : item.status === 'rejected'
                          ? ('rejected' as const)
                          : item.status === 'cancelled'
                            ? ('muted' as const)
                            : ('upcoming' as const),
                  },
                ].map((step) => (
                  <div
                    key={step.num}
                    className="relative z-10 flex flex-col items-center px-2 text-center"
                  >
                    <span
                      className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-all ${
                        step.state === 'done'
                          ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/25'
                          : step.state === 'active'
                            ? 'bg-amber-500 text-white ring-4 ring-amber-500/20'
                            : step.state === 'rejected'
                              ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/25'
                              : step.state === 'muted'
                                ? 'bg-slate-400 text-white dark:bg-slate-600'
                                : 'border-2 border-slate-200 bg-white text-slate-400 dark:border-white/[0.15] dark:bg-[#080F1F] dark:text-slate-500'
                      }`}
                    >
                      {step.state === 'done' ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                      ) : step.state === 'rejected' || step.state === 'muted' ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M18 6 6 18" />
                          <path d="m6 6 12 12" />
                        </svg>
                      ) : (
                        <span className="text-xs font-bold tabular-nums">
                          {step.num}
                        </span>
                      )}
                    </span>

                    <span className="mt-2 flex max-w-full items-center gap-1.5">
                      <span
                        className={`text-[11px] font-semibold tabular-nums ${
                          step.state === 'done'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : step.state === 'active'
                              ? 'text-amber-600 dark:text-amber-400'
                              : step.state === 'rejected'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {step.num}
                      </span>
                      <span className="truncate text-sm font-semibold text-slate-700 dark:text-[#F1F5F9]">
                        {step.title}
                      </span>
                    </span>

                    <span className="max-w-full truncate text-xs text-slate-400 dark:text-slate-400">
                      {step.subtitle}
                    </span>
                  </div>
                ))}
              </div>

              {/* Inline Review Confirmation */}
              {reviewDecision && isPending && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.1] dark:bg-[#080F1F]">
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {reviewDecision === 'approved'
                      ? 'Confirm Approval'
                      : 'Confirm Rejection'}
                  </div>
                  <input
                    type="text"
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Optional review note..."
                    className={INPUT_CLASS}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewDecision(null)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#111C35] dark:text-slate-200"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={reviewing}
                      onClick={handleConfirmReview}
                      className={`rounded-lg px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60 ${
                        reviewDecision === 'approved'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-rose-600 hover:bg-rose-700'
                      }`}
                    >
                      {reviewing
                        ? 'Submitting...'
                        : reviewDecision === 'approved'
                          ? 'Confirm Approve'
                          : 'Confirm Reject'}
                    </button>
                  </div>
                </div>
              )}
            </div>

          <form
            noValidate
            onSubmit={handleSubmit}
            className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Leave Details ({item.total_days} {item.total_days === 1 ? 'day' : 'days'})
                </h2>
                {item.review_note && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Review note: {item.review_note}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/attendance/leaves"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                >
                  {isPending ? 'Cancel' : '← Back'}
                </Link>
                {isPending && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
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
                  disabled={!isPending}
                  value={leaveTypeId}
                  onChange={(val) => {
                    setLeaveTypeId(val);
                    if (fieldErrors.leaveTypeId) {
                      setFieldErrors((p) => ({ ...p, leaveTypeId: undefined }));
                    }
                  }}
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
                  disabled={!isPending}
                  value={startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStartDate(val);
                    if (isHalfDay || endDate < val) setEndDate(val);
                    if (fieldErrors.startDate) {
                      setFieldErrors((p) => ({ ...p, startDate: undefined }));
                    }
                  }}
                  className={`${INPUT_CLASS} disabled:opacity-60`}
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
                  disabled={!isPending || isHalfDay}
                  value={isHalfDay ? startDate : endDate}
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
                    disabled={!isPending}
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
                      disabled={!isPending}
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
                  disabled={!isPending}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional reason for leave..."
                  className={`${INPUT_CLASS} disabled:opacity-60`}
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
                  disabled={!isPending}
                  value={attachmentUrl}
                  onChange={(e) => {
                    setAttachmentUrl(e.target.value);
                    if (fieldErrors.attachmentUrl) {
                      setFieldErrors((p) => ({ ...p, attachmentUrl: undefined }));
                    }
                  }}
                  placeholder="https://..."
                  className={`${INPUT_CLASS} disabled:opacity-60`}
                />
              </div>
            </div>
          </form>
          </>
        )
      )}
    </div>
  );
}

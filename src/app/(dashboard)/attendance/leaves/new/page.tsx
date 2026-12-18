'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/Select';
import {
  leaveRequestApi,
  leaveTypeApi,
  type HalfDayPeriod,
  type LeaveRequestCreateRequest,
  type LeaveTypeResponse,
} from '@/services/attendance';
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

function todayStr(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export default function NewLeaveRequestPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeResponse[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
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

  useEffect(() => {
    let active = true;
    Promise.all([
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      leaveTypeApi.list({ limit: 100, is_active: true }).catch(() => ({ data: [] })),
    ])
      .then(([empRes, typeRes]) => {
        if (!active) return;
        const emps = empRes.data ?? [];
        const types = typeRes.data ?? [];
        setEmployees(emps);
        setLeaveTypes(types);
        if (emps[0]?.id) setEmployeeId(emps[0].id);
        if (types[0]?.id) setLeaveTypeId(types[0].id);
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedLeaveType = useMemo(
    () => leaveTypes.find((t) => t.id === leaveTypeId) ?? null,
    [leaveTypes, leaveTypeId]
  );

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

    try {
      await leaveRequestApi.create(payload);
      toast.success('Leave request submitted');
      router.push('/attendance/leaves');
      router.refresh();
    } catch (err) {
      toast.error(
        'Submit failed',
        err instanceof ApiError ? err.message : 'Unable to submit leave request.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
          <Link
            href="/attendance/leaves"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Leave Requests
          </Link>
          <span>/</span>
          <span className="text-primary dark:text-[#22D3EE]">New Leave Request</span>
        </div>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Request Leave
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Submit a new employee leave request for manager review.
        </p>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Leave Details
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fields marked with * are required.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/attendance/leaves"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving || loadingOptions}
              className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
            >
              {saving ? 'Submitting...' : 'Submit Request'}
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
              disabled={loadingOptions}
              value={employeeId}
              onChange={(val) => {
                setEmployeeId(val);
                if (fieldErrors.employeeId) {
                  setFieldErrors((p) => ({ ...p, employeeId: undefined }));
                }
              }}
              placeholder={loadingOptions ? 'Loading...' : 'Select employee'}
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
              disabled={loadingOptions}
              value={leaveTypeId}
              onChange={(val) => {
                setLeaveTypeId(val);
                if (fieldErrors.leaveTypeId) {
                  setFieldErrors((p) => ({ ...p, leaveTypeId: undefined }));
                }
              }}
              placeholder={loadingOptions ? 'Loading...' : 'Select leave type'}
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
  );
}

"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/Select";
import {
  overtimeRequestApi,
  type OvertimeRequestCreateRequest,
  type OvertimeType,
} from "@/services/attendance";
import { employeeApi, type EmployeeResponse } from "@/services/employee";
import { toast } from "@/stores/useToastStore";
import { ApiError } from "@/types/api.types";

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50";

const DEFAULT_MULTIPLIER: Record<OvertimeType, string> = {
  weekday: "1.5",
  weekend: "2.0",
  holiday: "3.0",
};

function todayStr(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function calcHours(startTime: string, endTime: string): number | null {
  if (!startTime || !endTime) return null;
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;
  if (
    Number.isNaN(startMins) ||
    Number.isNaN(endMins) ||
    endMins <= startMins
  ) {
    return null;
  }
  return Math.round(((endMins - startMins) / 60) * 100) / 100;
}

export default function NewOvertimeRequestPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);

  const [employeeId, setEmployeeId] = useState("");
  const [overtimeDate, setOvertimeDate] = useState(todayStr);
  const [startTime, setStartTime] = useState("17:30");
  const [endTime, setEndTime] = useState("19:30");
  const [overtimeType, setOvertimeType] = useState<OvertimeType>("weekday");
  const [multiplier, setMultiplier] = useState("1.5");
  const [reason, setReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    employeeId?: string;
    overtimeDate?: string;
    startTime?: string;
    endTime?: string;
    multiplier?: string;
  }>({});

  useEffect(() => {
    let active = true;
    employeeApi
      .list({ limit: 200 })
      .then((res) => {
        if (!active) return;
        const emps = res.data ?? [];
        setEmployees(emps);
        if (emps.length > 0) setEmployeeId(emps[0].id);
      })
      .catch(() => {
        if (!active) return;
        toast.error("Unable to load employees");
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const computedHours = useMemo(
    () => calcHours(startTime, endTime),
    [startTime, endTime],
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (!employeeId) errs.employeeId = "Required";
    if (!overtimeDate) errs.overtimeDate = "Required";
    if (!startTime) errs.startTime = "Required";
    if (!endTime) {
      errs.endTime = "Required";
    } else if (computedHours === null) {
      errs.endTime = "Must be after start time";
    }
    const multNum = Number(multiplier);
    if (!multiplier || Number.isNaN(multNum) || multNum < 1 || multNum > 5) {
      errs.multiplier = "Must be between 1.0 and 5.0";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    try {
      const payload: OvertimeRequestCreateRequest = {
        employee_id: employeeId,
        overtime_date: overtimeDate,
        start_time: startTime.length === 5 ? `${startTime}:00` : startTime,
        end_time: endTime.length === 5 ? `${endTime}:00` : endTime,
        total_hours: computedHours,
        overtime_type: overtimeType,
        multiplier: multNum,
        reason: reason.trim() || null,
      };
      await overtimeRequestApi.create(payload);
      toast.success("Overtime request submitted");
      router.push("/attendance/overtime");
    } catch (err) {
      toast.error(
        "Submit failed",
        err instanceof ApiError
          ? err.message
          : "Unable to submit overtime request.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <Link
            href="/attendance/overtime"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-primary dark:text-slate-400 dark:hover:text-[#22D3EE]"
          >
            ← Back to Overtime Requests
          </Link>
          <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Request Overtime
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Submit weekday, weekend, or holiday overtime hours for manager
            approval.
          </p>
        </div>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              className={`block text-xs font-medium ${
                fieldErrors.employeeId
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              Employee *
              {fieldErrors.employeeId && (
                <span className="ml-1.5 font-normal">
                  ({fieldErrors.employeeId})
                </span>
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
              placeholder={
                loadingOptions ? "Loading employees..." : "Select employee"
              }
              options={employees.map((emp) => ({
                value: emp.id,
                label: `${emp.first_name} ${emp.last_name}${emp.employee_code ? ` (${emp.employee_code})` : ""}`,
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <label
              className={`block text-xs font-medium ${
                fieldErrors.overtimeDate
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              Overtime Date *
              {fieldErrors.overtimeDate && (
                <span className="ml-1.5 font-normal">
                  ({fieldErrors.overtimeDate})
                </span>
              )}
            </label>
            <input
              type="date"
              value={overtimeDate}
              onChange={(e) => {
                setOvertimeDate(e.target.value);
                if (fieldErrors.overtimeDate) {
                  setFieldErrors((p) => ({ ...p, overtimeDate: undefined }));
                }
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Overtime Type *
            </label>
            <Select
              ariaLabel="Overtime Type"
              value={overtimeType}
              onChange={(val) => {
                const next = val as OvertimeType;
                setOvertimeType(next);
                setMultiplier(DEFAULT_MULTIPLIER[next]);
              }}
              options={[
                { value: "weekday", label: "Weekday (1.5x)" },
                { value: "weekend", label: "Weekend (2.0x)" },
                { value: "holiday", label: "Public Holiday (3.0x)" },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label
              className={`block text-xs font-medium ${
                fieldErrors.startTime
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              Start Time *
              {fieldErrors.startTime && (
                <span className="ml-1.5 font-normal">
                  ({fieldErrors.startTime})
                </span>
              )}
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value);
                if (fieldErrors.startTime || fieldErrors.endTime) {
                  setFieldErrors((p) => ({
                    ...p,
                    startTime: undefined,
                    endTime: undefined,
                  }));
                }
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label
              className={`block text-xs font-medium ${
                fieldErrors.endTime
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              End Time *
              {fieldErrors.endTime && (
                <span className="ml-1.5 font-normal">
                  ({fieldErrors.endTime})
                </span>
              )}
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => {
                setEndTime(e.target.value);
                if (fieldErrors.endTime) {
                  setFieldErrors((p) => ({ ...p, endTime: undefined }));
                }
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label
              className={`block text-xs font-medium ${
                fieldErrors.multiplier
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              Rate Multiplier *
              {fieldErrors.multiplier && (
                <span className="ml-1.5 font-normal">
                  ({fieldErrors.multiplier})
                </span>
              )}
            </label>
            <input
              type="number"
              step="0.1"
              min="1"
              max="5"
              value={multiplier}
              onChange={(e) => {
                setMultiplier(e.target.value);
                if (fieldErrors.multiplier) {
                  setFieldErrors((p) => ({ ...p, multiplier: undefined }));
                }
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Calculated Duration
            </label>
            <div className="flex h-[42px] items-center rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 font-mono text-sm font-semibold text-slate-900 dark:border-white/[0.08] dark:bg-[#080F1F]/70 dark:text-[#22D3EE]">
              {computedHours !== null
                ? `${computedHours.toFixed(2)} hours`
                : "Invalid time range"}
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Reason / Task Description
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe the overtime work or project..."
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-white/[0.08]">
          <Link
            href="/attendance/overtime"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving || loadingOptions}
            className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? "Submitting..." : "Submit Overtime Request"}
          </button>
        </div>
      </form>
    </div>
  );
}

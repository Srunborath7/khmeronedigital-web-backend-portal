"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Select } from "@/components/ui/Select";
import {
  overtimeRequestApi,
  type OvertimeRequestResponse,
  type OvertimeStatus,
  type OvertimeType,
} from "@/services/attendance";
import { employeeApi, type EmployeeResponse } from "@/services/employee";
import { toast } from "@/stores/useToastStore";
import { ApiError } from "@/types/api.types";

const STATUS_BADGE: Record<OvertimeStatus, string> = {
  pending:
    "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  approved:
    "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  rejected:
    "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  cancelled:
    "bg-slate-100 text-slate-600 border border-slate-200 dark:bg-white/[0.08] dark:text-slate-300 dark:border-white/[0.1]",
};

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none disabled:opacity-60 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50";

function calcHours(startTime: string, endTime: string): number | null {
  if (!startTime || !endTime) return null;
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;
  if (Number.isNaN(startMins) || Number.isNaN(endMins) || endMins <= startMins) {
    return null;
  }
  return Math.round(((endMins - startMins) / 60) * 100) / 100;
}

export default function OvertimeRequestDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const requestId = params.id;

  const [item, setItem] = useState<OvertimeRequestResponse | null>(null);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overtimeDate, setOvertimeDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [overtimeType, setOvertimeType] = useState<OvertimeType>("weekday");
  const [multiplier, setMultiplier] = useState("1.5");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const [reviewDecision, setReviewDecision] = useState<"approved" | "rejected" | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqRes, empRes] = await Promise.all([
        overtimeRequestApi.getById(requestId),
        employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      ]);
      const data = reqRes.data;
      setItem(data);
      setEmployees(empRes.data ?? []);
      setOvertimeDate(data.overtime_date);
      setStartTime(data.start_time.slice(0, 5));
      setEndTime(data.end_time.slice(0, 5));
      setOvertimeType(data.overtime_type);
      setMultiplier(String(data.multiplier));
      setReason(data.reason ?? "");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Unable to load overtime request.",
      );
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const employee = useMemo(
    () => employees.find((e) => e.id === item?.employee_id) ?? null,
    [employees, item?.employee_id],
  );

  const computedHours = useMemo(
    () => calcHours(startTime, endTime),
    [startTime, endTime],
  );

  const isPending = item?.status === "pending";
  const canCancel = item?.status === "pending" || item?.status === "approved";

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!item || !isPending) return;
    if (computedHours === null) {
      toast.error("Invalid time range", "End time must be after start time.");
      return;
    }
    const multNum = Number(multiplier);
    if (Number.isNaN(multNum) || multNum < 1 || multNum > 5) {
      toast.error("Invalid multiplier", "Multiplier must be between 1.0 and 5.0.");
      return;
    }
    setSaving(true);
    try {
      const res = await overtimeRequestApi.update(item.id, {
        overtime_date: overtimeDate,
        start_time: startTime.length === 5 ? `${startTime}:00` : startTime,
        end_time: endTime.length === 5 ? `${endTime}:00` : endTime,
        total_hours: computedHours,
        overtime_type: overtimeType,
        multiplier: multNum,
        reason: reason.trim() || null,
      });
      setItem(res.data);
      toast.success("Overtime request updated");
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Unable to update overtime request.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleReviewConfirm(e: FormEvent) {
    e.preventDefault();
    if (!item || !reviewDecision) return;
    setReviewing(true);
    try {
      const res = await overtimeRequestApi.review(item.id, {
        status: reviewDecision,
        review_note: reviewNote.trim() || null,
      });
      setItem(res.data);
      setReviewDecision(null);
      setReviewNote("");
      toast.success(
        reviewDecision === "approved" ? "Overtime approved" : "Overtime rejected",
      );
    } catch (err) {
      toast.error(
        "Review failed",
        err instanceof ApiError ? err.message : "Unable to review overtime request.",
      );
    } finally {
      setReviewing(false);
    }
  }

  async function handleCancel() {
    if (!item) return;
    setBusyAction(true);
    try {
      const res = await overtimeRequestApi.cancel(item.id);
      setItem(res.data);
      toast.success("Overtime request cancelled");
    } catch (err) {
      toast.error(
        "Cancel failed",
        err instanceof ApiError ? err.message : "Unable to cancel request.",
      );
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDelete() {
    if (!item) return;
    setBusyAction(true);
    try {
      await overtimeRequestApi.remove(item.id);
      toast.success("Overtime request deleted");
      router.push("/attendance/overtime");
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : "Unable to delete request.",
      );
      setBusyAction(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
        Loading overtime request...
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
        <div>{error ?? "Overtime request not found."}</div>
        <Link
          href="/attendance/overtime"
          className="inline-flex rounded-xl border border-rose-300 px-3 py-1.5 font-medium hover:bg-rose-100 dark:border-rose-500/40"
        >
          ← Back to Overtime Requests
        </Link>
      </div>
    );
  }

  const workflowSteps = [
    {
      num: "01",
      title: "OT Submitted",
      subtitle: new Date(item.created_at).toLocaleDateString(),
      state: "done" as const,
    },
    {
      num: "02",
      title: "Manager Review",
      subtitle:
        item.status === "pending"
          ? "Awaiting approval"
          : item.reviewed_at
            ? new Date(item.reviewed_at).toLocaleDateString()
            : "Completed",
      state:
        item.status === "pending"
          ? ("current" as const)
          : item.status === "cancelled"
            ? ("muted" as const)
            : ("done" as const),
    },
    {
      num: "03",
      title:
        item.status === "approved"
          ? "Approved"
          : item.status === "rejected"
            ? "Rejected"
            : item.status === "cancelled"
              ? "Cancelled"
              : "Final Decision",
      subtitle:
        item.review_note ||
        (item.status === "pending" ? "Approve or reject below" : item.status),
      state:
        item.status === "approved"
          ? ("done" as const)
          : item.status === "rejected"
            ? ("rejected" as const)
            : ("muted" as const),
    },
  ];

  return (
    <div className="mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <Link
            href="/attendance/overtime"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-primary dark:text-slate-400 dark:hover:text-[#22D3EE]"
          >
            ← Back to Overtime Requests
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              {employee
                ? `${employee.first_name} ${employee.last_name}`
                : "Overtime Request"}
            </h1>
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_BADGE[item.status]}`}
            >
              {item.status}
            </span>
          </div>
          <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
            {item.overtime_date} • {item.start_time.slice(0, 5)} →{" "}
            {item.end_time.slice(0, 5)} ({Number(item.total_hours).toFixed(2)}h •{" "}
            {item.overtime_type} {item.multiplier}x)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPending && (
            <>
              <button
                type="button"
                onClick={() => setReviewDecision("approved")}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => setReviewDecision("rejected")}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700"
              >
                Reject
              </button>
            </>
          )}
          {canCancel && (
            <button
              type="button"
              disabled={busyAction}
              onClick={handleCancel}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-slate-200"
            >
              Cancel Request
            </button>
          )}
          <button
            type="button"
            disabled={busyAction}
            onClick={handleDelete}
            className="rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            Delete
          </button>
        </div>
      </div>

      {/* 3-Step Workflow Stepper */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="grid gap-4 sm:grid-cols-3">
          {workflowSteps.map((step) => (
            <div
              key={step.num}
              className="flex flex-col items-center rounded-xl px-3 py-2 text-center"
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${
                  step.state === "done"
                    ? "bg-emerald-500 text-white"
                    : step.state === "current"
                      ? "bg-amber-500 text-white ring-4 ring-amber-500/20"
                      : step.state === "rejected"
                        ? "bg-rose-500 text-white"
                        : "bg-slate-200 text-slate-500 dark:bg-white/[0.08] dark:text-slate-400"
                }`}
              >
                {step.state === "done"
                  ? "✓"
                  : step.state === "rejected"
                    ? "✕"
                    : step.num}
              </span>
              <span className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-[#F1F5F9]">
                <span className="text-[11px] font-mono text-slate-400">{step.num}</span>
                {step.title}
              </span>
              <span className="mt-0.5 max-w-full truncate text-xs text-slate-400">
                {step.subtitle}
              </span>
            </div>
          ))}
        </div>

        {/* Inline Approve / Reject Note Box */}
        {reviewDecision && isPending && (
          <form
            onSubmit={handleReviewConfirm}
            className="mt-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-end dark:border-white/[0.08] dark:bg-[#080F1F]/70"
          >
            <div className="flex-1 space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {reviewDecision === "approved"
                  ? "Approval Note (optional)"
                  : "Rejection Reason (optional)"}
              </label>
              <input
                type="text"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Add review note..."
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setReviewDecision(null);
                  setReviewNote("");
                }}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#111C35] dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reviewing}
                className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm disabled:opacity-60 ${
                  reviewDecision === "approved"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {reviewing
                  ? "Submitting..."
                  : reviewDecision === "approved"
                    ? "Confirm Approve"
                    : "Confirm Reject"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Edit / Details Form */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/[0.08]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Overtime Details
          </h2>
          {!isPending && (
            <span className="text-xs text-slate-400">
              Read-only ({item.status})
            </span>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Overtime Date
            </label>
            <input
              type="date"
              disabled={!isPending}
              value={overtimeDate}
              onChange={(e) => setOvertimeDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Overtime Type
            </label>
            <Select
              ariaLabel="Overtime Type"
              disabled={!isPending}
              value={overtimeType}
              onChange={(val) => setOvertimeType(val as OvertimeType)}
              options={[
                { value: "weekday", label: "Weekday" },
                { value: "weekend", label: "Weekend" },
                { value: "holiday", label: "Public Holiday" },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Start Time
            </label>
            <input
              type="time"
              disabled={!isPending}
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              End Time
            </label>
            <input
              type="time"
              disabled={!isPending}
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Rate Multiplier
            </label>
            <input
              type="number"
              step="0.1"
              min="1"
              max="5"
              disabled={!isPending}
              value={multiplier}
              onChange={(e) => setMultiplier(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Total Hours
            </label>
            <div className="flex h-[42px] items-center rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 font-mono text-sm font-semibold text-slate-900 dark:border-white/[0.08] dark:bg-[#080F1F]/70 dark:text-[#22D3EE]">
              {computedHours !== null
                ? `${computedHours.toFixed(2)} hours`
                : `${Number(item.total_hours).toFixed(2)} hours`}
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Reason
            </label>
            <textarea
              rows={3}
              disabled={!isPending}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {isPending && (
          <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-white/[0.08]">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  attendanceApi,
  employeeWorkScheduleApi,
  type AttendanceResponse,
  type AttendanceStatus,
  type EmployeeWorkScheduleResponse,
} from '@/services/attendance';
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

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

export default function MyCheckInPage() {
  const [me, setMe] = useState<EmployeeResponse | null>(null);
  const [mySchedule, setMySchedule] =
    useState<EmployeeWorkScheduleResponse | null>(null);
  const [records, setRecords] = useState<AttendanceResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [now, setNow] = useState(() => new Date());
  const [note, setNote] = useState('');
  const [acting, setActing] = useState<'in' | 'out' | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const fetchMyData = useCallback(async () => {
    const meRes = await employeeApi.me().catch(() => null);
    const emp = meRes?.data ?? null;
    if (!emp) {
      return {
        me: null,
        schedule: null,
        records: [] as AttendanceResponse[],
      };
    }

    const [schedListRes, attRes] = await Promise.all([
      employeeWorkScheduleApi
        .list({ employee_id: emp.id, is_active: true, limit: 20 })
        .catch(() => null),
      attendanceApi.myList({ limit: 30 }),
    ]);

    const today = new Date().toISOString().slice(0, 10);
    const activeSchedule =
      (schedListRes?.data ?? []).find(
        (s) =>
          (!s.effective_from || s.effective_from <= today) &&
          (!s.effective_to || s.effective_to >= today)
      ) ?? null;

    return {
      me: emp,
      schedule: activeSchedule,
      records: attRes.data ?? [],
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyData();
      setMe(data.me);
      setMySchedule(data.schedule);
      setRecords(data.records);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load your attendance.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchMyData]);

  useEffect(() => {
    let active = true;
    fetchMyData()
      .then((data) => {
        if (!active) return;
        setMe(data.me);
        setMySchedule(data.schedule);
        setRecords(data.records);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load your attendance.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchMyData]);

  const todayStr = useMemo(() => {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [now]);

  const todayRecord = useMemo(
    () => records.find((r) => r.attendance_date === todayStr) ?? null,
    [records, todayStr]
  );

  const canCheckIn = Boolean(me && !todayRecord && acting === null);
  const canCheckOut = Boolean(
    me &&
      todayRecord &&
      todayRecord.check_in_at &&
      !todayRecord.check_out_at &&
      acting === null
  );

  async function resolveCoordinates(): Promise<{
    latitude?: number;
    longitude?: number;
  }> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return {};
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
          }),
        () => resolve({}),
        { timeout: 2500 }
      );
    });
  }

  async function handleCheckIn() {
    if (!me) return;
    setActing('in');
    try {
      const coords = await resolveCoordinates();
      await attendanceApi.myCheckIn({
        source: 'web',
        note: note.trim() || null,
        ...coords,
      });
      toast.success('Checked in', 'Have a productive day!');
      setNote('');
      await reload();
    } catch (err) {
      toast.error(
        'Check-in failed',
        err instanceof ApiError ? err.message : 'Unable to check in.'
      );
    } finally {
      setActing(null);
    }
  }

  async function handleCheckOut() {
    if (!me) return;
    setActing('out');
    try {
      const coords = await resolveCoordinates();
      await attendanceApi.myCheckOut({
        source: 'web',
        note: note.trim() || null,
        ...coords,
      });
      toast.success('Checked out', 'Your work hours have been recorded.');
      setNote('');
      await reload();
    } catch (err) {
      toast.error(
        'Check-out failed',
        err instanceof ApiError ? err.message : 'Unable to check out.'
      );
    } finally {
      setActing(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              My Attendance
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Clock in and out for your own employee account.
            </p>
          </div>
          <div className="text-right">
            <p
              suppressHydrationWarning
              className="font-mono text-2xl font-bold tabular-nums text-primary dark:text-[#22D3EE]"
            >
              {now.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </p>
            <p
              suppressHydrationWarning
              className="text-xs text-slate-500 dark:text-slate-400"
            >
              {now.toLocaleDateString([], {
                weekday: 'long',
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading your employee profile...
        </div>
      ) : !me ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <p className="font-semibold">No employee profile linked to your account</p>
          <p className="mt-1 opacity-90">
            Link your user account in the Employee directory first so you can check in and out as yourself.
          </p>
          <Link
            href="/employee"
            className="mt-3 inline-flex rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary/90"
          >
            Go to Employees
          </Link>
        </div>
      ) : (
        <>
          {/* Self Check-In / Check-Out Card */}
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs md:col-span-2 dark:border-cyan-500/15 dark:bg-[#111C35]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-sm font-bold text-primary ring-1 ring-primary/20 dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
                    {(me.first_name[0] ?? '') + (me.last_name[0] ?? '')}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {me.first_name} {me.last_name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {me.employee_code}
                      {me.position ? ` · ${me.position}` : ''}
                    </p>
                  </div>
                </div>
                {todayRecord && (
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                      STATUS_BADGE[todayRecord.status]
                    }`}
                  >
                    {todayRecord.status.replace(/_/g, ' ')}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Working from office, remote, client visit..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50"
                />
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  disabled={!canCheckIn}
                  onClick={handleCheckIn}
                  className="flex-1 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {acting === 'in'
                    ? 'Checking In...'
                    : todayRecord?.check_in_at
                      ? `Checked In (${formatTime(todayRecord.check_in_at)})`
                      : 'Check In Now'}
                </button>
                <button
                  type="button"
                  disabled={!canCheckOut}
                  onClick={handleCheckOut}
                  className="flex-1 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {acting === 'out'
                    ? 'Checking Out...'
                    : todayRecord?.check_out_at
                      ? `Checked Out (${formatTime(todayRecord.check_out_at)})`
                      : 'Check Out Now'}
                </button>
              </div>
            </div>

            {/* Today's Shift & Summary */}
            <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Today&apos;s Summary
              </h2>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Schedule</span>
                  <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                    {mySchedule?.work_schedule?.name ??
                      todayRecord?.work_schedule?.name ??
                      'Default'}
                  </span>
                </div>
                {(mySchedule?.work_schedule || todayRecord?.work_schedule) && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Shift Hours</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {(
                        mySchedule?.work_schedule ?? todayRecord?.work_schedule
                      )?.start_time.slice(0, 5)}{' '}
                      –{' '}
                      {(
                        mySchedule?.work_schedule ?? todayRecord?.work_schedule
                      )?.end_time.slice(0, 5)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Check In</span>
                  <span className="font-mono font-medium text-slate-900 dark:text-[#F1F5F9]">
                    {formatTime(todayRecord?.check_in_at ?? null)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Check Out</span>
                  <span className="font-mono font-medium text-slate-900 dark:text-[#F1F5F9]">
                    {formatTime(todayRecord?.check_out_at ?? null)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-white/[0.08]">
                  <span className="text-slate-500 dark:text-slate-400">Worked</span>
                  <span className="font-semibold text-primary dark:text-[#22D3EE]">
                    {formatDuration(todayRecord?.worked_minutes ?? 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Attendance History */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <div className="border-b border-slate-100 px-5 py-4 dark:border-white/[0.08]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                My Recent Attendance
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm dark:divide-white/[0.08]">
                <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#080F1F]/60 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Check In</th>
                    <th className="px-5 py-3">Check Out</th>
                    <th className="px-5 py-3">Worked</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {records.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        No attendance history yet.
                      </td>
                    </tr>
                  ) : (
                    records.map((item) => (
                      <tr
                        key={item.id}
                        className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                      >
                        <td className="px-5 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                          {item.attendance_date}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-900 dark:text-[#F1F5F9]">
                          {formatTime(item.check_in_at)}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-900 dark:text-[#F1F5F9]">
                          {formatTime(item.check_out_at)}
                        </td>
                        <td className="px-5 py-3 text-xs tabular-nums text-slate-700 dark:text-slate-300">
                          {formatDuration(item.worked_minutes)}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                              STATUS_BADGE[item.status]
                            }`}
                          >
                            {item.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

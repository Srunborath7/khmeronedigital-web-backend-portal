'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Select } from '@/components/ui/Select';
import {
  attendanceApi,
  type AttendanceResponse,
  type AttendanceStatus,
} from '@/services/attendance';
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const STATUS_OPTIONS: AttendanceStatus[] = [
  'present',
  'late',
  'absent',
  'half_day',
  'on_leave',
  'holiday',
];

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

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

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

type ModalMode = 'quick' | 'manual';

export default function AttendanceLogsPage() {
  const [attendances, setAttendances] = useState<AttendanceResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Add Attendance Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ModalMode>('quick');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [note, setNote] = useState('');
  const [acting, setActing] = useState<'in' | 'out' | 'manual' | null>(null);

  // Manual Entry fields
  const [manualDate, setManualDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [manualCheckIn, setManualCheckIn] = useState('08:00');
  const [manualCheckOut, setManualCheckOut] = useState('17:00');
  const [manualStatus, setManualStatus] = useState<AttendanceStatus>('present');

  const fetchAttendanceData = useCallback(async () => {
    const [attRes, empRes] = await Promise.all([
      attendanceApi.list({
        limit: 200,
        status: statusFilter === 'all' ? undefined : statusFilter,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);

    return {
      attendances: attRes.data ?? [],
      employees: empRes.data ?? [],
    };
  }, [statusFilter, dateFrom, dateTo]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAttendanceData();
      setAttendances(data.attendances);
      setEmployees(data.employees);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load attendance logs.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchAttendanceData]);

  useEffect(() => {
    let active = true;
    fetchAttendanceData()
      .then((data) => {
        if (!active) return;
        setAttendances(data.attendances);
        setEmployees(data.employees);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load attendance logs.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAttendanceData]);

  const employeeMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees]
  );

  const filteredAttendances = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return attendances;
    return attendances.filter((item) => {
      const emp = employeeMap.get(item.employee_id);
      const empName = emp ? `${emp.first_name} ${emp.last_name}`.toLowerCase() : '';
      const empCode = emp?.employee_code.toLowerCase() ?? '';
      return (
        empName.includes(q) ||
        empCode.includes(q) ||
        item.attendance_date.includes(q) ||
        (item.check_in_note ?? '').toLowerCase().includes(q)
      );
    });
  }, [attendances, search, employeeMap]);

  const stats = useMemo(() => {
    let present = 0;
    let late = 0;
    let workedMinutes = 0;
    for (const item of filteredAttendances) {
      if (item.status === 'present') present += 1;
      if (item.status === 'late') late += 1;
      workedMinutes += item.worked_minutes ?? 0;
    }
    return { present, late, workedMinutes };
  }, [filteredAttendances]);

  const hasFilters = Boolean(search || statusFilter !== 'all' || dateFrom || dateTo);

  function openModal(mode: ModalMode = 'quick') {
    setModalMode(mode);
    setNote('');
    setModalOpen(true);
  }

  async function handleQuickCheckIn() {
    if (!selectedEmployeeId) {
      toast.warning('Select employee', 'Please choose an employee first.');
      return;
    }
    setActing('in');
    try {
      await attendanceApi.checkIn({
        employee_id: selectedEmployeeId,
        source: 'web',
        note: note.trim() || null,
      });
      toast.success('Checked in', 'Employee check-in recorded.');
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(
        'Check-in failed',
        err instanceof ApiError ? err.message : 'Unable to check in.'
      );
    } finally {
      setActing(null);
    }
  }

  async function handleQuickCheckOut() {
    if (!selectedEmployeeId) {
      toast.warning('Select employee', 'Please choose an employee first.');
      return;
    }
    setActing('out');
    try {
      await attendanceApi.checkOut({
        employee_id: selectedEmployeeId,
        source: 'web',
        note: note.trim() || null,
      });
      toast.success('Checked out', 'Employee check-out recorded.');
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(
        'Check-out failed',
        err instanceof ApiError ? err.message : 'Unable to check out.'
      );
    } finally {
      setActing(null);
    }
  }

  async function handleManualCreate(e: FormEvent) {
    e.preventDefault();
    if (!selectedEmployeeId || !manualDate) {
      toast.warning('Missing fields', 'Select an employee and attendance date.');
      return;
    }

    const checkInIso = manualCheckIn ? `${manualDate}T${manualCheckIn}:00` : null;
    const checkOutIso = manualCheckOut ? `${manualDate}T${manualCheckOut}:00` : null;

    let workedMinutes = 0;
    if (checkInIso && checkOutIso) {
      const diff = Math.floor(
        (new Date(checkOutIso).getTime() - new Date(checkInIso).getTime()) / 60000
      );
      if (diff < 0) {
        toast.warning('Invalid times', 'Check-out time must be after check-in time.');
        return;
      }
      workedMinutes = diff;
    }

    setActing('manual');
    try {
      await attendanceApi.create({
        employee_id: selectedEmployeeId,
        attendance_date: manualDate,
        check_in_at: checkInIso,
        check_out_at: checkOutIso,
        check_in_source: 'manual',
        check_out_source: checkOutIso ? 'manual' : null,
        check_in_note: note.trim() || null,
        status: manualStatus,
        worked_minutes: workedMinutes,
      });
      toast.success('Attendance added', 'Manual attendance record saved.');
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to create record.'
      );
    } finally {
      setActing(null);
    }
  }

  async function handleDelete(item: AttendanceResponse) {
    try {
      await attendanceApi.remove(item.id);
      toast.success('Attendance deleted');
      await loadAll();
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete record.'
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Attendance Logs
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Review employee attendance records and record check-ins or check-outs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => openModal('quick')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Attendance
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Present
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {stats.present}
            </p>
          </div>
          <span className="ml-auto text-xs tabular-nums text-slate-400">records</span>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Late Arrivals
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {stats.late}
            </p>
          </div>
          <span className="ml-auto text-xs tabular-nums text-slate-400">records</span>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-[#06B6D4]/15 dark:text-[#22D3EE]">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M12 20V10" />
              <path d="M18 20V4" />
              <path d="M6 20v-4" />
            </svg>
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Worked
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {formatDuration(stats.workedMinutes)}
            </p>
          </div>
          <span className="ml-auto text-xs tabular-nums text-slate-400">
            {filteredAttendances.length} total
          </span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by employee, code, or note..."
            className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
          />

          <div className="w-44">
            <Select
              ariaLabel="Filter by attendance status"
              value={statusFilter}
              onChange={(val) =>
                setStatusFilter(val as 'all' | AttendanceStatus)
              }
              capitalize
              options={[
                { value: 'all', label: 'All statuses' },
                ...STATUS_OPTIONS.map((st) => ({
                  value: st,
                  label: st.replace(/_/g, ' '),
                })),
              ]}
            />
          </div>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Date from"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:border-primary focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Date to"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:border-primary focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
                setDateFrom('');
                setDateTo('');
              }}
              className="rounded-xl px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Attendance Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm dark:divide-white/[0.08]">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#080F1F]/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Employee</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Schedule</th>
                <th className="px-5 py-3.5">Check In</th>
                <th className="px-5 py-3.5">Check Out</th>
                <th className="px-5 py-3.5">Worked</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Loading attendance records...
                  </td>
                </tr>
              ) : filteredAttendances.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No attendance records found. Click &quot;+ Add Attendance&quot; to record check-in/out.
                  </td>
                </tr>
              ) : (
                filteredAttendances.map((item) => {
                  const emp = employeeMap.get(item.employee_id);
                  const fullName = emp
                    ? `${emp.first_name} ${emp.last_name}`
                    : item.employee_id;
                  const initials = emp
                    ? `${emp.first_name[0] ?? ''}${emp.last_name[0] ?? ''}`.toUpperCase()
                    : 'EM';

                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-semibold text-primary ring-1 ring-primary/20 dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
                            {initials}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-slate-900 dark:text-[#F1F5F9]">
                              {fullName}
                            </div>
                            {emp && (
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {emp.employee_code}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {item.attendance_date}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {item.work_schedule?.name ?? 'Default'}
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <div className="font-mono font-medium text-slate-900 dark:text-[#F1F5F9]">
                          {formatTime(item.check_in_at)}
                        </div>
                        <div className="text-[11px] capitalize text-slate-400">
                          {item.check_in_source}
                          {item.late_minutes > 0 && (
                            <span className="ml-1.5 text-amber-600 dark:text-amber-400">
                              +{item.late_minutes}m late
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <div className="font-mono font-medium text-slate-900 dark:text-[#F1F5F9]">
                          {formatTime(item.check_out_at)}
                        </div>
                        {item.early_leave_minutes > 0 && (
                          <div className="text-[11px] text-amber-600 dark:text-amber-400">
                            -{item.early_leave_minutes}m early
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <div className="font-medium tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                          {formatDuration(item.worked_minutes)}
                        </div>
                        {item.overtime_minutes > 0 && (
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                            +{formatDuration(item.overtime_minutes)} OT
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                            STATUS_BADGE[item.status]
                          }`}
                        >
                          {item.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Attendance Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Add Attendance
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Select an employee to record check-in/out or a manual attendance entry.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.08] dark:hover:text-slate-200"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-white/[0.08] dark:bg-[#080F1F]">
              <button
                type="button"
                onClick={() => setModalMode('quick')}
                className={`rounded-lg py-2 text-xs font-medium transition ${
                  modalMode === 'quick'
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
                }`}
              >
                Check-In / Check-Out
              </button>
              <button
                type="button"
                onClick={() => setModalMode('manual')}
                className={`rounded-lg py-2 text-xs font-medium transition ${
                  modalMode === 'manual'
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
                }`}
              >
                Manual Entry
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Employee *
                </label>
                <Select
                  ariaLabel="Select employee"
                  value={selectedEmployeeId}
                  onChange={setSelectedEmployeeId}
                  placeholder="Select employee..."
                  options={[
                    { value: '', label: 'Select employee...' },
                    ...employees.map((emp) => ({
                      value: emp.id,
                      label: `${emp.first_name} ${emp.last_name} (${emp.employee_code})`,
                    })),
                  ]}
                />
              </div>

              {modalMode === 'quick' ? (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Note (optional)
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Office check-in, remote, client visit..."
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      disabled={acting !== null}
                      onClick={handleQuickCheckIn}
                      className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-500 disabled:opacity-60"
                    >
                      {acting === 'in' ? 'Checking in...' : 'Check In'}
                    </button>
                    <button
                      type="button"
                      disabled={acting !== null}
                      onClick={handleQuickCheckOut}
                      className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-primary/90 disabled:opacity-60"
                    >
                      {acting === 'out' ? 'Checking out...' : 'Check Out'}
                    </button>
                  </div>
                </>
              ) : (
                <form onSubmit={handleManualCreate} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Date *
                      </label>
                      <input
                        type="date"
                        value={manualDate}
                        onChange={(e) => setManualDate(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Status
                      </label>
                      <Select
                        ariaLabel="Attendance status"
                        value={manualStatus}
                        onChange={(val) =>
                          setManualStatus(val as AttendanceStatus)
                        }
                        capitalize
                        options={STATUS_OPTIONS.map((st) => ({
                          value: st,
                          label: st.replace(/_/g, ' '),
                        }))}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Check-In Time
                      </label>
                      <input
                        type="time"
                        value={manualCheckIn}
                        onChange={(e) => setManualCheckIn(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Check-Out Time
                      </label>
                      <input
                        type="time"
                        value={manualCheckOut}
                        onChange={(e) => setManualCheckOut(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Note (optional)
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Manual entry by HR..."
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={acting !== null}
                      className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-primary/90 disabled:opacity-60"
                    >
                      {acting === 'manual' ? 'Saving...' : 'Save Record'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

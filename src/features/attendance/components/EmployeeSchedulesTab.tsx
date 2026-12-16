'use client';

import { useState, type FormEvent } from 'react';
import { Select } from '@/components/ui/Select';
import {
  employeeWorkScheduleApi,
  type EmployeeWorkScheduleResponse,
  type WorkScheduleResponse,
} from '@/services/attendance';
import type { EmployeeResponse } from '@/services/employee';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

interface EmployeeSchedulesTabProps {
  assignments: EmployeeWorkScheduleResponse[];
  employees: EmployeeResponse[];
  schedules: WorkScheduleResponse[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

export function EmployeeSchedulesTab({
  assignments,
  employees,
  schedules,
  loading,
  onRefresh,
}: EmployeeSchedulesTabProps) {
  const [employeeId, setEmployeeId] = useState('');
  const [workScheduleId, setWorkScheduleId] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [effectiveTo, setEffectiveTo] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const employeeMap = new Map(employees.map((e) => [e.id, e]));

  async function handleAssign(e: FormEvent) {
    e.preventDefault();
    if (!employeeId || !workScheduleId || !effectiveFrom) {
      toast.warning(
        'Missing fields',
        'Please select an employee, work schedule, and effective start date.'
      );
      return;
    }

    setSaving(true);
    try {
      await employeeWorkScheduleApi.create({
        employee_id: employeeId,
        work_schedule_id: workScheduleId,
        effective_from: effectiveFrom,
        effective_to: effectiveTo || null,
        notes: notes.trim() || null,
      });
      toast.success('Schedule assigned', 'Employee work schedule saved.');
      setEmployeeId('');
      setWorkScheduleId('');
      setEffectiveTo('');
      setNotes('');
      await onRefresh();
    } catch (err) {
      toast.error(
        'Assignment failed',
        err instanceof ApiError ? err.message : 'Unable to assign work schedule.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: EmployeeWorkScheduleResponse) {
    try {
      await employeeWorkScheduleApi.remove(item.id);
      toast.success('Assignment removed');
      await onRefresh();
    } catch (err) {
      toast.error(
        'Remove failed',
        err instanceof ApiError ? err.message : 'Unable to remove assignment.'
      );
    }
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleAssign}
        className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-white/[0.08]">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Assign Employee Schedule
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Override the company default schedule for an individual employee.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? 'Assigning...' : 'Assign Schedule'}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Employee *
            </label>
            <Select
              ariaLabel="Employee"
              value={employeeId}
              onChange={setEmployeeId}
              placeholder="Select employee"
              options={[
                { value: '', label: 'Select employee' },
                ...employees.map((emp) => ({
                  value: emp.id,
                  label: `${emp.first_name} ${emp.last_name} (${emp.employee_code})`,
                })),
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Work Schedule *
            </label>
            <Select
              ariaLabel="Work Schedule"
              value={workScheduleId}
              onChange={setWorkScheduleId}
              placeholder="Select schedule"
              options={[
                { value: '', label: 'Select schedule' },
                ...schedules.map((s) => ({
                  value: s.id,
                  label: `${s.name} (${s.start_time.slice(0, 5)}-${s.end_time.slice(0, 5)})`,
                })),
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Effective From *
            </label>
            <input
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Effective To
            </label>
            <input
              type="date"
              value={effectiveTo}
              onChange={(e) => setEffectiveTo(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note"
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm dark:divide-white/[0.08]">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#080F1F]/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Employee</th>
                <th className="px-5 py-3.5">Work Schedule</th>
                <th className="px-5 py-3.5">Shift Hours</th>
                <th className="px-5 py-3.5">Effective Range</th>
                <th className="px-5 py-3.5">Notes</th>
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
                    Loading employee schedules...
                  </td>
                </tr>
              ) : assignments.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No custom employee schedule assignments yet. Employees use the default company schedule.
                  </td>
                </tr>
              ) : (
                assignments.map((item) => {
                  const emp = employeeMap.get(item.employee_id);
                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                          {emp
                            ? `${emp.first_name} ${emp.last_name}`
                            : item.employee_id}
                        </div>
                        {emp && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {emp.employee_code}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                        {item.work_schedule?.name ?? item.work_schedule_id}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {item.work_schedule
                          ? `${item.work_schedule.start_time.slice(0, 5)} – ${item.work_schedule.end_time.slice(0, 5)}`
                          : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {item.effective_from} → {item.effective_to ?? 'Ongoing'}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.notes ?? '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
                        >
                          Remove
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
    </div>
  );
}

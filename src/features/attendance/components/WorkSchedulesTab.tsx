'use client';

import { useState, type FormEvent } from 'react';
import {
  workScheduleApi,
  type Weekday,
  type WorkScheduleCreateRequest,
  type WorkScheduleResponse,
} from '@/services/attendance';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const ALL_DAYS: Array<{ key: Weekday; label: string }> = [
  { key: 'mon', label: 'Mon' },
  { key: 'tue', label: 'Tue' },
  { key: 'wed', label: 'Wed' },
  { key: 'thu', label: 'Thu' },
  { key: 'fri', label: 'Fri' },
  { key: 'sat', label: 'Sat' },
  { key: 'sun', label: 'Sun' },
];

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

interface WorkSchedulesTabProps {
  schedules: WorkScheduleResponse[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

export function WorkSchedulesTab({
  schedules,
  loading,
  onRefresh,
}: WorkSchedulesTabProps) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<WorkScheduleResponse | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('17:00');
  const [breakStart, setBreakStart] = useState('12:00');
  const [breakEnd, setBreakEnd] = useState('13:00');
  const [breakMinutes, setBreakMinutes] = useState('60');
  const [graceLate, setGraceLate] = useState('15');
  const [earlyLeave, setEarlyLeave] = useState('0');
  const [workingDays, setWorkingDays] = useState<Weekday[]>([
    'mon',
    'tue',
    'wed',
    'thu',
    'fri',
  ]);
  const [isDefault, setIsDefault] = useState(false);
  const [isFlexible, setIsFlexible] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setName('');
    setDescription('');
    setStartTime('08:00');
    setEndTime('17:00');
    setBreakStart('12:00');
    setBreakEnd('13:00');
    setBreakMinutes('60');
    setGraceLate('15');
    setEarlyLeave('0');
    setWorkingDays(['mon', 'tue', 'wed', 'thu', 'fri']);
    setIsDefault(false);
    setIsFlexible(false);
    setNameError(null);
    setShowForm(true);
  }

  function openEdit(item: WorkScheduleResponse) {
    setEditing(item);
    setName(item.name);
    setDescription(item.description ?? '');
    setStartTime(item.start_time.slice(0, 5));
    setEndTime(item.end_time.slice(0, 5));
    setBreakStart(item.break_start_time ? item.break_start_time.slice(0, 5) : '');
    setBreakEnd(item.break_end_time ? item.break_end_time.slice(0, 5) : '');
    setBreakMinutes(String(item.break_minutes));
    setGraceLate(String(item.grace_late_minutes));
    setEarlyLeave(String(item.early_leave_minutes));
    setWorkingDays(item.working_days);
    setIsDefault(item.is_default);
    setIsFlexible(item.is_flexible);
    setNameError(null);
    setShowForm(true);
  }

  function toggleDay(day: Weekday) {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setNameError('Required');
      return;
    }
    if (workingDays.length === 0) {
      toast.warning('Select working days', 'Choose at least one working day.');
      return;
    }

    setSaving(true);
    const payload: WorkScheduleCreateRequest = {
      name: name.trim(),
      description: description.trim() || null,
      start_time: `${startTime}:00`,
      end_time: `${endTime}:00`,
      break_start_time: breakStart ? `${breakStart}:00` : null,
      break_end_time: breakEnd ? `${breakEnd}:00` : null,
      break_minutes: Number(breakMinutes) || 0,
      grace_late_minutes: Number(graceLate) || 0,
      early_leave_minutes: Number(earlyLeave) || 0,
      working_days: workingDays,
      is_default: isDefault,
      is_flexible: isFlexible,
    };

    try {
      if (editing) {
        await workScheduleApi.update(editing.id, payload);
        toast.success('Work schedule updated', payload.name);
      } else {
        await workScheduleApi.create(payload);
        toast.success('Work schedule created', payload.name);
      }
      setShowForm(false);
      await onRefresh();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save work schedule.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: WorkScheduleResponse) {
    try {
      await workScheduleApi.remove(item.id);
      toast.success('Work schedule deleted', item.name);
      await onRefresh();
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete schedule.'
      );
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Work Schedules
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure shift hours, break duration, working days, and grace periods.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
        >
          + New Schedule
        </button>
      </div>

      {showForm && (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/20 dark:bg-[#111C35]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {editing ? `Edit Schedule · ${editing.code}` : 'New Work Schedule'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Define shift timing and attendance tolerance rules.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
              >
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Schedule'}
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                className={`block text-xs font-medium ${
                  nameError
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Schedule Name *
                {nameError && (
                  <span className="ml-1.5 font-normal">({nameError})</span>
                )}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                placeholder="Standard Office (Mon-Fri)"
                className={`${INPUT_CLASS} ${
                  nameError
                    ? 'border-rose-400 focus:border-rose-500 dark:border-rose-500/60'
                    : ''
                }`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional notes"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Start Time *
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                End Time *
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Break Minutes
              </label>
              <input
                type="number"
                min={0}
                max={480}
                value={breakMinutes}
                onChange={(e) => setBreakMinutes(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Break Start
              </label>
              <input
                type="time"
                value={breakStart}
                onChange={(e) => setBreakStart(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Break End
              </label>
              <input
                type="time"
                value={breakEnd}
                onChange={(e) => setBreakEnd(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Late Grace (m)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={graceLate}
                  onChange={(e) => setGraceLate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Early Leave (m)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={earlyLeave}
                  onChange={(e) => setEarlyLeave(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Working Days
            </p>
            <div className="flex flex-wrap gap-2">
              {ALL_DAYS.map((day) => {
                const active = workingDays.includes(day.key);
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => toggleDay(day.key)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-primary bg-primary/10 text-primary dark:border-[#22D3EE]/50 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                        : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-slate-400'
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              Set as default company schedule
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isFlexible}
                onChange={(e) => setIsFlexible(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              Flexible hours (skip late penalty)
            </label>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading work schedules...
        </div>
      ) : schedules.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          No work schedules configured yet. Click &quot;+ New Schedule&quot; to create one.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {schedules.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                        {item.name}
                      </h3>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                        {item.code}
                      </span>
                      {item.is_default && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                          Default
                        </span>
                      )}
                      {item.is_flexible && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                          Flexible
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-mono font-medium">
                    {item.start_time.slice(0, 5)} – {item.end_time.slice(0, 5)}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span>{item.break_minutes}m break</span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span>{item.grace_late_minutes}m late grace</span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {ALL_DAYS.map((day) => {
                    const active = item.working_days.includes(day.key);
                    return (
                      <span
                        key={day.key}
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                          active
                            ? 'bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                            : 'bg-slate-100 text-slate-400 dark:bg-white/[0.04] dark:text-slate-500'
                        }`}
                      >
                        {day.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.06]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Select } from '@/components/ui/Select';
import { YearHolidayCalendar } from '@/features/attendance/components/YearHolidayCalendar';
import {
  eventApi,
  holidayCalendarApi,
  type EventResponse,
  type HolidayCalendarResponse,
  type HolidayPresetItem,
} from '@/services/attendance';
import { ApiError } from '@/types/api.types';

const MONTH_OPTIONS = [
  { value: '0', label: 'មករា · Jan' },
  { value: '1', label: 'កុម្ភៈ · Feb' },
  { value: '2', label: 'មីនា · Mar' },
  { value: '3', label: 'មេសា · Apr' },
  { value: '4', label: 'ឧសភា · May' },
  { value: '5', label: 'មិថុនា · Jun' },
  { value: '6', label: 'កក្កដា · Jul' },
  { value: '7', label: 'សីហា · Aug' },
  { value: '8', label: 'កញ្ញា · Sep' },
  { value: '9', label: 'តុលា · Oct' },
  { value: '10', label: 'វិច្ឆិកា · Nov' },
  { value: '11', label: 'ធ្នូ · Dec' },
];

function getSundayStr(d: Date): string {
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  utc.setUTCDate(utc.getUTCDate() - utc.getUTCDay());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${utc.getUTCFullYear()}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}`;
}

export default function EmployeePublicHolidaysPage() {
  const [holidays, setHolidays] = useState<HolidayCalendarResponse[]>([]);
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [khmerPresets, setKhmerPresets] = useState<HolidayPresetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'week' | 'month' | 'year'>('year');
  const [khmerCalendar, setKhmerCalendar] = useState(true);
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth());
  const [weekStartDate, setWeekStartDate] = useState(() => getSundayStr(new Date()));

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      holidayCalendarApi.list({ limit: 200, holiday_type: 'public' }),
      holidayCalendarApi.getKhmerPresets(selectedYear).catch(() => ({ data: [] })),
      eventApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ])
      .then(([res, presetsRes, eventsRes]) => {
        if (!active) return;
        setHolidays(res.data ?? []);
        setKhmerPresets(presetsRes.data ?? []);
        setEvents(eventsRes.data ?? []);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load public holidays.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedYear]);

  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    const list: Array<{ value: string; label: string }> = [];
    for (let y = current - 5; y <= current + 5; y += 1) {
      list.push({ value: String(y), label: String(y) });
    }
    return list;
  }, []);

  function shiftWeek(deltaDays: number) {
    const [y, m, d] = weekStartDate.split('-').map(Number);
    const next = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
    const pad = (n: number) => String(n).padStart(2, '0');
    const nextStr = `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
    setWeekStartDate(nextStr);
    setSelectedYear(next.getUTCFullYear());
    setSelectedMonth(next.getUTCMonth());
  }

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Public Holidays
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Official public holiday calendar for employees (read-only).
          </p>
        </div>

        <Link
          href="/attendance"
          className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
        >
          ← Back
        </Link>
      </div>

      {/* Odoo-style Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-white/[0.08] dark:bg-[#080F1F]">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => Math.max(2000, y - 1))}
              aria-label="Previous year"
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#111C35]"
            >
              ←
            </button>
            <div className="w-24">
              <Select
                ariaLabel="Select year"
                size="sm"
                triggerClassName="border-transparent bg-transparent font-mono font-semibold"
                value={String(selectedYear)}
                onChange={(val) => setSelectedYear(Number(val))}
                options={yearOptions}
              />
            </div>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => Math.min(2100, y + 1))}
              aria-label="Next year"
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#111C35]"
            >
              →
            </button>
          </div>

          {viewMode === 'week' && (
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-white/[0.08] dark:bg-[#080F1F]">
              <button
                type="button"
                onClick={() => shiftWeek(-7)}
                aria-label="Previous week"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#111C35]"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setWeekStartDate(getSundayStr(now));
                  setSelectedYear(now.getFullYear());
                  setSelectedMonth(now.getMonth());
                }}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-white hover:text-slate-900 dark:text-slate-200 dark:hover:bg-[#111C35]"
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => shiftWeek(7)}
                aria-label="Next week"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#111C35]"
              >
                →
              </button>
            </div>
          )}

          {viewMode === 'month' && (
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-white/[0.08] dark:bg-[#080F1F]">
              <button
                type="button"
                onClick={() => {
                  if (selectedMonth === 0) {
                    setSelectedMonth(11);
                    setSelectedYear((y) => Math.max(2000, y - 1));
                  } else {
                    setSelectedMonth((m) => m - 1);
                  }
                }}
                aria-label="Previous month"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#111C35]"
              >
                ←
              </button>
              <div className="w-32">
                <Select
                  ariaLabel="Select month"
                  size="sm"
                  triggerClassName="border-transparent bg-transparent font-medium"
                  value={String(selectedMonth)}
                  onChange={(val) => setSelectedMonth(Number(val))}
                  options={MONTH_OPTIONS}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (selectedMonth === 11) {
                    setSelectedMonth(0);
                    setSelectedYear((y) => Math.min(2100, y + 1));
                  } else {
                    setSelectedMonth((m) => m + 1);
                  }
                }}
                aria-label="Next month"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#111C35]"
              >
                →
              </button>
            </div>
          )}

        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-white/[0.08] dark:bg-[#080F1F]">
            {(['week', 'month', 'year'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                  viewMode === mode
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setKhmerCalendar((v) => !v)}
            className={`inline-flex h-9 items-center rounded-xl border px-3 text-xs font-medium transition ${
              khmerCalendar
                ? 'border-primary/40 bg-primary/10 text-primary dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                : 'border-slate-200 bg-white text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]'
            }`}
          >
            ប្រតិទិនខ្មែរ
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200/70 dark:bg-white/[0.07]" />
          <div className="grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.06]"
              />
            ))}
          </div>
        </div>
      ) : (
        <YearHolidayCalendar
          year={selectedYear}
          viewMode={viewMode}
          selectedMonth={viewMode === 'month' ? selectedMonth : null}
          weekStartDate={weekStartDate}
          holidays={holidays}
          events={events}
          khmerPresets={khmerPresets}
          khmerCalendar={khmerCalendar}
          readOnly
        />
      )}
    </div>
  );
}

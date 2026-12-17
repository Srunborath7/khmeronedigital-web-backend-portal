'use client';

import { useMemo } from 'react';
import type {
  HolidayCalendarResponse,
  HolidayPresetItem,
  HolidayType,
} from '@/services/attendance';

const MONTHS: Array<{ en: string; kh: string }> = [
  { en: 'January', kh: 'មករា' },
  { en: 'February', kh: 'កុម្ភៈ' },
  { en: 'March', kh: 'មីនា' },
  { en: 'April', kh: 'មេសា' },
  { en: 'May', kh: 'ឧសភា' },
  { en: 'June', kh: 'មិថុនា' },
  { en: 'July', kh: 'កក្កដា' },
  { en: 'August', kh: 'សីហា' },
  { en: 'September', kh: 'កញ្ញា' },
  { en: 'October', kh: 'តុលា' },
  { en: 'November', kh: 'វិច្ឆិកា' },
  { en: 'December', kh: 'ធ្នូ' },
];

const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS_KH = ['អា', 'ច', 'អ', 'ព', 'ព្រ', 'សុ', 'ស'];

const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];

export function toKhmerNumber(value: number | string): string {
  return String(value).replace(/\d/g, (d) => KHMER_DIGITS[Number(d)] ?? d);
}

const TYPE_CELL_STYLE: Record<HolidayType, string> = {
  public:
    'bg-primary text-white font-semibold shadow-xs dark:bg-[#06B6D4] dark:text-[#080F1F]',
  company:
    'bg-emerald-600 text-white font-semibold shadow-xs dark:bg-emerald-500 dark:text-[#080F1F]',
  regional:
    'bg-amber-500 text-white font-semibold shadow-xs dark:bg-amber-400 dark:text-[#080F1F]',
};

interface YearHolidayCalendarProps {
  year: number;
  selectedMonth?: number | null;
  holidays: HolidayCalendarResponse[];
  khmerPresets?: HolidayPresetItem[];
  khmerCalendar?: boolean;
  onSelectDate: (
    dateStr: string,
    existingHoliday?: HolidayCalendarResponse,
    preset?: HolidayPresetItem
  ) => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function YearHolidayCalendar({
  year,
  selectedMonth = null,
  holidays,
  khmerPresets = [],
  khmerCalendar = true,
  onSelectDate,
}: YearHolidayCalendarProps) {
  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  }, []);

  // Buddhist Era (ព.ស.) spans BE_START = year + 543 (Jan-Apr/May) to year + 544 (after Khmer New Year)
  const beStart = year + 543;
  const beEnd = year + 544;

  // Map YYYY-MM-DD -> HolidayCalendarResponse[] (supports multiple holidays on the same date)
  const holidaysByDate = useMemo(() => {
    const map = new Map<string, HolidayCalendarResponse[]>();
    const addEntry = (key: string, h: HolidayCalendarResponse) => {
      const list = map.get(key) ?? [];
      if (!list.some((existing) => existing.id === h.id)) {
        list.push(h);
        map.set(key, list);
      }
    };
    for (const h of holidays) {
      if (h.holiday_date.startsWith(`${year}-`)) {
        addEntry(h.holiday_date, h);
      } else if (h.is_recurring) {
        const [, mm, dd] = h.holiday_date.split('-');
        if (mm && dd) {
          addEntry(`${year}-${mm}-${dd}`, h);
        }
      }
    }
    return map;
  }, [holidays, year]);

  const khmerPresetByDate = useMemo(() => {
    const map = new Map<string, HolidayPresetItem>();
    if (!khmerCalendar) return map;
    for (const preset of khmerPresets) {
      map.set(preset.holiday_date, preset);
    }
    return map;
  }, [khmerPresets, khmerCalendar]);

  const yearSummary = useMemo(() => {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const daysInYear = isLeap ? 366 : 365;
    let savedCount = 0;
    let paidCount = 0;
    const uniqueDates = new Set<string>();

    for (const [dateStr, list] of holidaysByDate.entries()) {
      uniqueDates.add(dateStr);
      savedCount += list.length;
      for (const h of list) {
        if (h.is_paid) paidCount += 1;
      }
    }

    let presetOnlyCount = 0;
    for (const dateStr of khmerPresetByDate.keys()) {
      if (!uniqueDates.has(dateStr)) {
        uniqueDates.add(dateStr);
        presetOnlyCount += 1;
      }
    }

    return {
      daysInYear,
      savedCount,
      paidCount,
      presetOnlyCount,
      totalUniqueDates: uniqueDates.size,
    };
  }, [holidaysByDate, khmerPresetByDate, year]);

  const weekdays = khmerCalendar ? WEEKDAYS_KH : WEEKDAYS_EN;

  return (
    <div className="space-y-4">
      {/* Legend & Buddhist Era Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3 text-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-primary dark:bg-[#06B6D4]" />
            {khmerCalendar ? 'បុណ្យជាតិ (Public)' : 'Public'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-emerald-500" />
            {khmerCalendar ? 'ក្រុមហ៊ុន (Company)' : 'Company'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500 dark:bg-amber-400" />
            {khmerCalendar ? 'តំបន់ (Regional)' : 'Regional'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full border border-dashed border-primary bg-primary/15 dark:border-[#22D3EE] dark:bg-[#22D3EE]/15" />
            {khmerCalendar ? 'ប្រតិទិនខ្មែរ (KH Event)' : 'KH Event'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full ring-2 ring-primary dark:ring-[#22D3EE]" />
            {khmerCalendar ? 'ថ្ងៃនេះ (Today)' : 'Today'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400">
          {khmerCalendar && (
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
              គ.ស. {toKhmerNumber(year)} · ព.ស. {toKhmerNumber(beStart)}–{toKhmerNumber(beEnd)}
            </span>
          )}
          <span>
            <span className="font-semibold text-slate-800 dark:text-[#F1F5F9]">
              {khmerCalendar
                ? toKhmerNumber(yearSummary.totalUniqueDates)
                : yearSummary.totalUniqueDates}
            </span>{' '}
            / {khmerCalendar ? toKhmerNumber(yearSummary.daysInYear) : yearSummary.daysInYear}{' '}
            {khmerCalendar ? 'ថ្ងៃឈប់សម្រាក' : 'holiday days'}
          </span>
          <span className="text-slate-300 dark:text-slate-600">·</span>
          <span>
            Saved:{' '}
            <span className="font-semibold text-slate-800 dark:text-[#F1F5F9]">
              {yearSummary.savedCount}
            </span>{' '}
            ({yearSummary.paidCount} paid)
            {yearSummary.presetOnlyCount > 0 && (
              <>
                {' '}
                · Presets:{' '}
                <span className="font-semibold text-primary dark:text-[#22D3EE]">
                  {yearSummary.presetOnlyCount}
                </span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Month or 12-Month Grid */}
      {selectedMonth !== null ? (
        (() => {
          const month = MONTHS[selectedMonth];
          const firstDayOfWeek = new Date(year, selectedMonth, 1).getDay();
          const daysInMonth = new Date(year, selectedMonth + 1, 0).getDate();
          const cells: Array<number | null> = [];
          for (let i = 0; i < firstDayOfWeek; i += 1) cells.push(null);
          for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

          return (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {khmerCalendar
                    ? `${month.kh} · ${month.en} ${toKhmerNumber(year)}`
                    : `${month.en} ${year}`}
                </h3>
              </div>

              <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-400 dark:text-slate-500">
                {weekdays.map((wd, idx) => (
                  <span
                    key={`month-wd-${idx}`}
                    className={
                      idx === 0 || idx === 6
                        ? 'text-rose-400/80 dark:text-rose-400/70'
                        : ''
                    }
                  >
                    {wd}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {cells.map((day, idx) => {
                  if (day === null) {
                    return <div key={`m-empty-${idx}`} className="min-h-[84px]" />;
                  }
                  const dateStr = `${year}-${pad2(selectedMonth + 1)}-${pad2(day)}`;
                  const dayHolidays = holidaysByDate.get(dateStr) ?? [];
                  const primaryHoliday = dayHolidays[0];
                  const preset =
                    dayHolidays.length === 0
                      ? khmerPresetByDate.get(dateStr)
                      : undefined;
                  const isToday = dateStr === todayStr;
                  const dayOfWeek = (firstDayOfWeek + day - 1) % 7;
                  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      title={
                        dayHolidays.length > 0
                          ? `${dayHolidays.map((h) => h.name).join(', ')} — Double-click to edit`
                          : preset
                            ? `${preset.name} — Double-click to add`
                            : `${dateStr} — Double-click to add event`
                      }
                      onDoubleClick={() =>
                        onSelectDate(dateStr, primaryHoliday, preset)
                      }
                      className={`flex min-h-[84px] flex-col items-start justify-between gap-1 rounded-xl border p-2 text-left transition ${
                        primaryHoliday
                          ? 'border-primary/40 bg-primary/10 hover:bg-primary/15 dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/15'
                          : preset
                            ? 'border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/5'
                            : 'border-slate-100 bg-slate-50/50 hover:bg-slate-100 dark:border-white/[0.06] dark:bg-[#080F1F]/50 dark:hover:bg-white/[0.06]'
                      } ${
                        isToday
                          ? 'ring-2 ring-primary dark:ring-[#22D3EE]'
                          : ''
                      }`}
                    >
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          primaryHoliday || preset
                            ? 'text-primary dark:text-[#22D3EE]'
                            : isWeekend
                              ? 'text-rose-400/80'
                              : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {khmerCalendar ? toKhmerNumber(day) : day}
                      </span>
                      {dayHolidays.length > 0 ? (
                        <div className="w-full space-y-1">
                          {dayHolidays.map((h) => (
                            <span
                              key={h.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectDate(dateStr, h);
                              }}
                              className={`block truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-tight ${TYPE_CELL_STYLE[h.holiday_type]}`}
                            >
                              {h.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        preset && (
                          <span className="line-clamp-2 w-full rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-tight text-primary dark:text-[#22D3EE]">
                            {preset.name}
                          </span>
                        )
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {MONTHS.map((month, monthIndex) => {
          const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
          const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
          const monthHolidays: Array<{
            day: number;
            item?: HolidayCalendarResponse;
            preset?: HolidayPresetItem;
          }> = [];

          const cells: Array<number | null> = [];
          for (let i = 0; i < firstDayOfWeek; i += 1) {
            cells.push(null);
          }
          for (let d = 1; d <= daysInMonth; d += 1) {
            cells.push(d);
            const key = `${year}-${pad2(monthIndex + 1)}-${pad2(d)}`;
            const hits = holidaysByDate.get(key) ?? [];
            const preset = khmerPresetByDate.get(key);
            if (hits.length > 0) {
              for (const hit of hits) {
                monthHolidays.push({ day: d, item: hit });
              }
            } else if (preset) {
              monthHolidays.push({ day: d, preset });
            }
          }

          return (
            <div
              key={month.en}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {khmerCalendar ? `${month.kh} · ${month.en}` : month.en}
                    </h3>
                  </div>
                  {monthHolidays.length > 0 && (
                    <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                      {khmerCalendar
                        ? toKhmerNumber(monthHolidays.length)
                        : monthHolidays.length}
                    </span>
                  )}
                </div>

                <div className="mb-1.5 grid grid-cols-7 text-center text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                  {weekdays.map((wd, idx) => (
                    <span
                      key={`${month.en}-wd-${idx}`}
                      className={
                        idx === 0 || idx === 6
                          ? 'text-rose-400/80 dark:text-rose-400/70'
                          : ''
                      }
                    >
                      {wd}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {cells.map((day, idx) => {
                    if (day === null) {
                      return <span key={`empty-${idx}`} className="h-7" />;
                    }
                    const dateStr = `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
                    const dayHolidays = holidaysByDate.get(dateStr) ?? [];
                    const holiday = dayHolidays[0];
                    const preset =
                      dayHolidays.length === 0
                        ? khmerPresetByDate.get(dateStr)
                        : undefined;
                    const isToday = dateStr === todayStr;
                    const dayOfWeek = (firstDayOfWeek + day - 1) % 7;
                    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

                    return (
                      <button
                        key={dateStr}
                        type="button"
                        title={
                          dayHolidays.length > 0
                            ? `${dayHolidays.map((h) => h.name).join(', ')} — Double-click to edit`
                            : preset
                              ? `${preset.name} — Double-click to add`
                              : `${dateStr} — Double-click to add event`
                        }
                        onDoubleClick={() => onSelectDate(dateStr, holiday, preset)}
                        className={`flex h-7 w-full items-center justify-center rounded-lg text-[11px] tabular-nums transition ${
                          holiday
                            ? TYPE_CELL_STYLE[holiday.holiday_type]
                            : preset
                              ? 'border border-dashed border-primary/50 bg-primary/10 font-semibold text-primary hover:bg-primary/20 dark:border-[#22D3EE]/50 dark:bg-[#22D3EE]/10 dark:text-[#22D3EE]'
                              : isWeekend
                                ? 'text-rose-400/80 hover:bg-slate-100 dark:text-rose-400/75 dark:hover:bg-white/[0.06]'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.08]'
                        } ${
                          isToday
                            ? 'ring-2 ring-primary ring-offset-1 ring-offset-white dark:ring-[#22D3EE] dark:ring-offset-[#111C35]'
                            : ''
                        }`}
                      >
                        {khmerCalendar ? toKhmerNumber(day) : day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {monthHolidays.length > 0 && (
                <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 dark:border-white/[0.08]">
                  {monthHolidays.map(({ day, item, preset }) => (
                    <button
                      key={`${monthIndex}-${day}-${item?.id ?? preset?.holiday_date}`}
                      type="button"
                      onClick={() =>
                        onSelectDate(
                          `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`,
                          item,
                          preset
                        )
                      }
                      className="flex w-full items-center gap-2 rounded-md px-1.5 py-0.5 text-left text-[11px] transition hover:bg-slate-50 dark:hover:bg-white/[0.05]"
                    >
                      <span className="w-5 shrink-0 font-mono font-semibold text-primary dark:text-[#22D3EE]">
                        {khmerCalendar ? toKhmerNumber(pad2(day)) : pad2(day)}
                      </span>
                      <span
                        className={`truncate ${
                          item
                            ? 'text-slate-700 dark:text-slate-200'
                            : 'text-slate-500 italic dark:text-slate-400'
                        }`}
                      >
                        {item?.name ?? preset?.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        </div>
      )}
    </div>
  );
}

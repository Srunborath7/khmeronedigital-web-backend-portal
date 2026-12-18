"use client";

import { useMemo } from "react";
import {
  getKhmerLunarDate,
  toKhmerDigits,
} from "@/features/attendance/utils/khmerLunar";
import type {
  EventResponse,
  HolidayCalendarResponse,
  HolidayPresetItem,
  HolidayType,
} from "@/services/attendance";

const MONTHS: Array<{ en: string; kh: string }> = [
  { en: "January", kh: "មករា" },
  { en: "February", kh: "កុម្ភៈ" },
  { en: "March", kh: "មីនា" },
  { en: "April", kh: "មេសា" },
  { en: "May", kh: "ឧសភា" },
  { en: "June", kh: "មិថុនា" },
  { en: "July", kh: "កក្កដា" },
  { en: "August", kh: "សីហា" },
  { en: "September", kh: "កញ្ញា" },
  { en: "October", kh: "តុលា" },
  { en: "November", kh: "វិច្ឆិកា" },
  { en: "December", kh: "ធ្នូ" },
];

const WEEKDAYS_EN = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const WEEKDAYS_KH = ["អា", "ច", "អ", "ព", "ព្រ", "សុ", "ស"];
const WEEKDAYS_FULL_KH = [
  "អាទិត្យ",
  "ចន្ទ",
  "អង្គារ",
  "ពុធ",
  "ព្រហស្បតិ៍",
  "សុក្រ",
  "សៅរ៍",
];

export function toKhmerNumber(value: number | string): string {
  return toKhmerDigits(value);
}

function formatEventTime(ev: EventResponse): string {
  if (ev.is_all_day) return "All day";
  const start = new Date(ev.start_at);
  const end = new Date(ev.end_at);
  if (Number.isNaN(start.getTime())) return "";
  const fmt = (d: Date) =>
    d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `${fmt(start)} – ${fmt(end)}`;
}

const TYPE_CELL_STYLE: Record<HolidayType, string> = {
  public:
    "bg-primary text-white font-semibold shadow-xs dark:bg-[#06B6D4] dark:text-[#080F1F]",
  company:
    "bg-emerald-600 text-white font-semibold shadow-xs dark:bg-emerald-500 dark:text-[#080F1F]",
  regional:
    "bg-amber-500 text-white font-semibold shadow-xs dark:bg-amber-400 dark:text-[#080F1F]",
};

interface YearHolidayCalendarProps {
  year: number;
  viewMode?: "week" | "month" | "year";
  selectedMonth?: number | null;
  weekStartDate?: string;
  holidays: HolidayCalendarResponse[];
  events?: EventResponse[];
  khmerPresets?: HolidayPresetItem[];
  khmerCalendar?: boolean;
  readOnly?: boolean;
  onSelectDate?: (
    dateStr: string,
    existingHoliday?: HolidayCalendarResponse,
    preset?: HolidayPresetItem,
  ) => void;
  onSelectEvent?: (ev: EventResponse) => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function YearHolidayCalendar({
  year,
  viewMode,
  selectedMonth = null,
  weekStartDate,
  holidays,
  events = [],
  khmerPresets = [],
  khmerCalendar = true,
  readOnly = false,
  onSelectDate,
  onSelectEvent,
}: YearHolidayCalendarProps) {
  function handleDateSelect(
    dateStr: string,
    existingHoliday?: HolidayCalendarResponse,
    preset?: HolidayPresetItem,
  ) {
    if (readOnly) return;
    onSelectDate?.(dateStr, existingHoliday, preset);
  }

  function handleEventSelect(ev: EventResponse) {
    if (readOnly) return;
    onSelectEvent?.(ev);
  }
  const effectiveMode: "week" | "month" | "year" =
    viewMode ?? (selectedMonth !== null ? "month" : "year");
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
        const [, mm, dd] = h.holiday_date.split("-");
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

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventResponse[]>();
    for (const ev of events) {
      const d = new Date(ev.start_at);
      if (Number.isNaN(d.getTime()) || d.getFullYear() !== year) continue;
      const key = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events, year]);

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

  function renderAgendaList(
    days: Array<{ dateStr: string; dayNum: number; dow: number }>,
    heading: string,
  ) {
    const activeDays = days.filter((d) => {
      const hasH = (holidaysByDate.get(d.dateStr)?.length ?? 0) > 0;
      const hasE = (eventsByDate.get(d.dateStr)?.length ?? 0) > 0;
      const hasP = !hasH && khmerPresetByDate.has(d.dateStr);
      return hasH || hasE || hasP;
    });

    if (activeDays.length === 0) {
      return (
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-6 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          No holidays or company events in this {heading}. Click any date above
          to add one.
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <h4 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Events & Holidays Detail ({activeDays.length}{" "}
          {activeDays.length === 1 ? "day" : "days"})
        </h4>
        <div className="space-y-3">
          {activeDays.map((d) => {
            const dayHolidays = holidaysByDate.get(d.dateStr) ?? [];
            const dayEvents = eventsByDate.get(d.dateStr) ?? [];
            const preset =
              dayHolidays.length === 0
                ? khmerPresetByDate.get(d.dateStr)
                : undefined;
            const lunar = getKhmerLunarDate(d.dateStr);
            const isWeekend = d.dow === 0 || d.dow === 6;

            return (
              <div
                key={`agenda-${d.dateStr}`}
                className="flex items-start gap-3 sm:gap-4"
              >
                {/* Left Date Column (like Khmer Lunar Calendar) */}
                <div className="w-14 shrink-0 pt-1.5 text-center sm:w-16">
                  <div
                    className={`text-xs font-medium ${
                      isWeekend
                        ? "text-rose-500 dark:text-rose-400"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {khmerCalendar
                      ? WEEKDAYS_FULL_KH[d.dow]
                      : WEEKDAYS_EN[d.dow]}
                  </div>
                  <div className="text-xl font-bold leading-tight tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                    {d.dayNum}
                  </div>
                  {khmerCalendar && (
                    <div className="mt-0.5 text-[10px] font-medium text-primary dark:text-[#22D3EE]">
                      {lunar.phaseLabel}
                    </div>
                  )}
                </div>

                {/* Right Detail Cards */}
                <div className="min-w-0 flex-1 space-y-2">
                  {dayHolidays.map((h) => (
                    <button
                      key={`ag-h-${h.id}`}
                      type="button"
                      onClick={() => handleDateSelect(d.dateStr, h)}
                      className={`w-full rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-left transition dark:border-white/[0.08] dark:bg-[#080F1F]/60 ${
                        readOnly
                          ? "cursor-default"
                          : "hover:border-primary/40 hover:bg-slate-50 dark:hover:border-[#22D3EE]/40"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            h.holiday_type === "public"
                              ? "text-rose-600 dark:text-rose-400"
                              : h.holiday_type === "company"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {h.name}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${TYPE_CELL_STYLE[h.holiday_type]}`}
                          >
                            {h.holiday_type}
                          </span>
                          <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-white/[0.08] dark:text-slate-300">
                            {h.is_paid ? "Paid" : "Unpaid"}
                          </span>
                          {h.is_recurring && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                              Annual
                            </span>
                          )}
                        </div>
                      </div>
                      {h.description && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {h.description}
                        </p>
                      )}
                      {khmerCalendar && (
                        <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                          {lunar.fullLabel}
                        </p>
                      )}
                    </button>
                  ))}

                  {preset && (
                    <button
                      type="button"
                      onClick={() =>
                        handleDateSelect(d.dateStr, undefined, preset)
                      }
                      className={`w-full rounded-2xl border border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-left transition dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/5 ${
                        readOnly ? "cursor-default" : "hover:bg-primary/10"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-primary dark:text-[#22D3EE]">
                          {preset.name}
                        </span>
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                          {readOnly ? "KH Preset" : "KH Preset · Click to add"}
                        </span>
                      </div>
                      {khmerCalendar && (
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {lunar.fullLabel}
                        </p>
                      )}
                    </button>
                  )}

                  {dayEvents.map((ev) => (
                    <button
                      key={`ag-ev-${ev.id}`}
                      type="button"
                      onClick={() => handleEventSelect(ev)}
                      style={{ borderLeftColor: ev.color || "#2563EB" }}
                      className={`w-full rounded-2xl border border-slate-200/80 border-l-4 bg-slate-50/70 px-4 py-3 text-left transition dark:border-white/[0.08] dark:bg-[#080F1F]/60 ${
                        readOnly
                          ? "cursor-default"
                          : "hover:border-primary/40 hover:bg-slate-50 dark:hover:border-[#22D3EE]/40"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-blue-600 dark:text-[#22D3EE]">
                          {ev.title}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-slate-200/70 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-700 dark:bg-white/[0.08] dark:text-slate-200">
                            {formatEventTime(ev)}
                          </span>
                          {ev.event_type && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                              {ev.event_type.name}
                            </span>
                          )}
                        </div>
                      </div>
                      {ev.location && (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          📍 {ev.location}
                        </p>
                      )}
                      {ev.description && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {ev.description}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Legend & Buddhist Era Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3 text-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-primary dark:bg-[#06B6D4]" />
            {khmerCalendar ? "បុណ្យជាតិ (Public)" : "Public"}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-emerald-500" />
            {khmerCalendar ? "ក្រុមហ៊ុន (Company)" : "Company"}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500 dark:bg-amber-400" />
            {khmerCalendar ? "តំបន់ (Regional)" : "Regional"}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full border border-dashed border-primary bg-primary/15 dark:border-[#22D3EE] dark:bg-[#22D3EE]/15" />
            {khmerCalendar ? "ប្រតិទិនខ្មែរ (KH Event)" : "KH Event"}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full ring-2 ring-primary dark:ring-[#22D3EE]" />
            {khmerCalendar ? "ថ្ងៃនេះ (Today)" : "Today"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400">
          {khmerCalendar && (
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
              គ.ស. {toKhmerNumber(year)} · ព.ស. {toKhmerNumber(beStart)}–
              {toKhmerNumber(beEnd)}
            </span>
          )}
          <span>
            <span className="font-semibold text-slate-800 dark:text-[#F1F5F9]">
              {khmerCalendar
                ? toKhmerNumber(yearSummary.totalUniqueDates)
                : yearSummary.totalUniqueDates}
            </span>{" "}
            /{" "}
            {khmerCalendar
              ? toKhmerNumber(yearSummary.daysInYear)
              : yearSummary.daysInYear}{" "}
            {khmerCalendar ? "ថ្ងៃឈប់សម្រាក" : "holiday days"}
          </span>
          <span className="text-slate-300 dark:text-slate-600">·</span>
          <span>
            Saved:{" "}
            <span className="font-semibold text-slate-800 dark:text-[#F1F5F9]">
              {yearSummary.savedCount}
            </span>{" "}
            ({yearSummary.paidCount} paid)
            {yearSummary.presetOnlyCount > 0 && (
              <>
                {" "}
                · Presets:{" "}
                <span className="font-semibold text-primary dark:text-[#22D3EE]">
                  {yearSummary.presetOnlyCount}
                </span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Week, Month, or 12-Month Grid */}
      {effectiveMode === "week" && weekStartDate ? (
        (() => {
          const [sy, sm, sd] = weekStartDate.split("-").map(Number);
          const startUtc = new Date(Date.UTC(sy, (sm || 1) - 1, sd || 1));
          const weekDays = Array.from({ length: 7 }, (_, i) => {
            const d = new Date(startUtc.getTime() + i * 86400000);
            const dateStr = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
            return {
              dateStr,
              yearNum: d.getUTCFullYear(),
              monthIdx: d.getUTCMonth(),
              dayNum: d.getUTCDate(),
              dow: i,
              lunar: getKhmerLunarDate(dateStr),
            };
          });
          const firstLunar = weekDays[0].lunar;
          const lastLunar = weekDays[6].lunar;
          const lunarRangeLabel =
            firstLunar.monthName === lastLunar.monthName
              ? `ខែ${firstLunar.monthName} ${lastLunar.animalYear} · ព.ស. ${toKhmerNumber(firstLunar.beYear)}`
              : `ខែ${firstLunar.monthName} - ${lastLunar.monthName} ${lastLunar.animalYear} · ព.ស. ${toKhmerNumber(lastLunar.beYear)}`;

          return (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {MONTHS[weekDays[0].monthIdx]?.en} {weekDays[0].dayNum} –{" "}
                    {MONTHS[weekDays[6].monthIdx]?.en} {weekDays[6].dayNum},{" "}
                    {weekDays[6].yearNum}
                  </h3>
                  {khmerCalendar && (
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                      {lunarRangeLabel}
                    </span>
                  )}
                </div>

                <div className="grid gap-3 md:grid-cols-7">
                  {weekDays.map((wd) => {
                    const dayHolidays = holidaysByDate.get(wd.dateStr) ?? [];
                    const dayEvents = eventsByDate.get(wd.dateStr) ?? [];
                    const primaryHoliday = dayHolidays[0];
                    const preset =
                      dayHolidays.length === 0
                        ? khmerPresetByDate.get(wd.dateStr)
                        : undefined;
                    const isToday = wd.dateStr === todayStr;
                    const isWeekend = wd.dow === 0 || wd.dow === 6;

                    return (
                      <div
                        key={wd.dateStr}
                        onClick={() =>
                          handleDateSelect(wd.dateStr, primaryHoliday, preset)
                        }
                        role={readOnly ? undefined : "button"}
                        tabIndex={readOnly ? undefined : 0}
                        onKeyDown={(e) => {
                          if (readOnly) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleDateSelect(
                              wd.dateStr,
                              primaryHoliday,
                              preset,
                            );
                          }
                        }}
                        className={`flex min-h-[260px] flex-col justify-between rounded-xl border p-3 text-left transition ${
                          readOnly ? "" : "cursor-pointer"
                        } ${
                          isToday
                            ? "border-primary bg-primary/5 ring-2 ring-primary/40 dark:border-[#22D3EE] dark:bg-[#22D3EE]/10 dark:ring-[#22D3EE]/40"
                            : "border-slate-200/80 bg-slate-50/50 hover:border-primary/40 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:hover:border-[#22D3EE]/40"
                        }`}
                      >
                        <div className="space-y-2.5">
                          {/* Day Header + Khmer Lunar */}
                          <div className="border-b border-slate-200/70 pb-2 dark:border-white/[0.08]">
                            <div className="flex items-center justify-between">
                              <span
                                className={`text-[11px] font-semibold ${
                                  isWeekend
                                    ? "text-rose-500 dark:text-rose-400"
                                    : "text-slate-500 dark:text-slate-400"
                                }`}
                              >
                                {khmerCalendar
                                  ? `${WEEKDAYS_FULL_KH[wd.dow]} · ${WEEKDAYS_EN[wd.dow]}`
                                  : WEEKDAYS_EN[wd.dow]}
                              </span>
                              <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                                {khmerCalendar
                                  ? `${toKhmerNumber(wd.dayNum)} (${wd.dayNum})`
                                  : wd.dayNum}
                              </span>
                            </div>
                            {khmerCalendar && (
                              <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                                <span className="font-medium text-primary dark:text-[#22D3EE]">
                                  {wd.lunar.phaseLabel} · {wd.lunar.monthName}
                                </span>
                                {wd.lunar.isSilaDay && (
                                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
                                    {wd.lunar.isFullMoon
                                      ? "ពេញបូណ៌មី"
                                      : wd.lunar.isNewMoon
                                        ? "ដាច់ខែ"
                                        : "ថ្ងៃសីល"}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Detailed Holidays */}
                          {dayHolidays.map((h) => (
                            <div
                              key={h.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDateSelect(wd.dateStr, h);
                              }}
                              className="space-y-1 rounded-lg border border-primary/25 bg-white p-2 shadow-2xs transition hover:border-primary dark:border-[#22D3EE]/30 dark:bg-[#111C35]"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${TYPE_CELL_STYLE[h.holiday_type]}`}
                                >
                                  {h.holiday_type}
                                </span>
                                {h.is_paid && (
                                  <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                                    Paid
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                                {h.name}
                              </div>
                              {h.description && (
                                <p className="line-clamp-2 text-[10px] text-slate-500 dark:text-slate-400">
                                  {h.description}
                                </p>
                              )}
                            </div>
                          ))}

                          {/* Khmer Preset */}
                          {preset && (
                            <div className="rounded-lg border border-dashed border-primary/40 bg-primary/5 p-2 dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/5">
                              <span className="text-[9px] font-semibold uppercase text-primary dark:text-[#22D3EE]">
                                KH Preset
                              </span>
                              <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                                {preset.name}
                              </div>
                            </div>
                          )}

                          {/* Detailed Company Events */}
                          {dayEvents.map((ev) => (
                            <div
                              key={ev.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectEvent?.(ev);
                              }}
                              style={{ borderLeftColor: ev.color || "#2563EB" }}
                              className="space-y-1 rounded-lg border border-slate-200/80 border-l-4 bg-white p-2 shadow-2xs transition hover:border-primary/50 dark:border-white/[0.1] dark:bg-[#111C35]"
                            >
                              <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                                <span className="font-mono font-medium">
                                  {formatEventTime(ev)}
                                </span>
                                {ev.event_type && (
                                  <span className="truncate rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-700 dark:bg-white/[0.08] dark:text-slate-300">
                                    {ev.event_type.name}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                                {ev.title}
                              </div>
                              {ev.location && (
                                <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                  📍 {ev.location}
                                </div>
                              )}
                              {ev.description && (
                                <p className="line-clamp-2 text-[10px] text-slate-500 dark:text-slate-400">
                                  {ev.description}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>

                        {!readOnly && (
                          <div className="mt-3 pt-1 text-center text-[10px] font-medium text-slate-400 dark:text-slate-500">
                            + Click to add
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              {renderAgendaList(
                weekDays.map((w) => ({
                  dateStr: w.dateStr,
                  dayNum: w.dayNum,
                  dow: w.dow,
                })),
                "week",
              )}
            </div>
          );
        })()
      ) : effectiveMode === "month" && selectedMonth !== null ? (
        (() => {
          const month = MONTHS[selectedMonth];
          const firstDayOfWeek = new Date(year, selectedMonth, 1).getDay();
          const daysInMonth = new Date(year, selectedMonth + 1, 0).getDate();
          const firstLunar = getKhmerLunarDate(
            `${year}-${pad2(selectedMonth + 1)}-01`,
          );
          const lastLunar = getKhmerLunarDate(
            `${year}-${pad2(selectedMonth + 1)}-${pad2(daysInMonth)}`,
          );
          const cells: Array<number | null> = [];
          for (let i = 0; i < firstDayOfWeek; i += 1) cells.push(null);
          for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

          return (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {khmerCalendar
                      ? `${month.kh} · ${month.en} ${toKhmerNumber(year)}`
                      : `${month.en} ${year}`}
                  </h3>
                  {khmerCalendar && (
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                      {firstLunar.monthName === lastLunar.monthName
                        ? `${firstLunar.monthName}`
                        : `${firstLunar.monthName} - ${lastLunar.monthName}`}{" "}
                      {lastLunar.animalYear} · ព.ស.{" "}
                      {toKhmerNumber(lastLunar.beYear)}
                    </span>
                  )}
                </div>

                <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-400 dark:text-slate-500">
                  {weekdays.map((wd, idx) => (
                    <span
                      key={`month-wd-${idx}`}
                      className={
                        idx === 0 || idx === 6
                          ? "text-rose-400/80 dark:text-rose-400/70"
                          : ""
                      }
                    >
                      {wd}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-2">
                  {cells.map((day, idx) => {
                    if (day === null) {
                      return (
                        <div key={`m-empty-${idx}`} className="min-h-[118px]" />
                      );
                    }
                    const dateStr = `${year}-${pad2(selectedMonth + 1)}-${pad2(day)}`;
                    const dayHolidays = holidaysByDate.get(dateStr) ?? [];
                    const dayEvents = eventsByDate.get(dateStr) ?? [];
                    const primaryHoliday = dayHolidays[0];
                    const preset =
                      dayHolidays.length === 0
                        ? khmerPresetByDate.get(dateStr)
                        : undefined;
                    const lunar = khmerCalendar
                      ? getKhmerLunarDate(dateStr)
                      : null;
                    const isToday = dateStr === todayStr;
                    const dayOfWeek = (firstDayOfWeek + day - 1) % 7;
                    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

                    return (
                      <button
                        key={dateStr}
                        type="button"
                        title={
                          dayHolidays.length > 0
                            ? `${dayHolidays.map((h) => h.name).join(", ")} — Click to choose action`
                            : preset
                              ? `${preset.name} — Click to choose action`
                              : `${dateStr} — Click to add Company Event or Holiday`
                        }
                        onClick={() =>
                          handleDateSelect(dateStr, primaryHoliday, preset)
                        }
                        className={`flex min-h-[118px] flex-col items-start justify-start gap-1.5 rounded-xl border p-2 text-left transition ${
                          primaryHoliday
                            ? "border-primary/40 bg-primary/10 hover:bg-primary/15 dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/15"
                            : preset
                              ? "border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/5"
                              : "border-slate-100 bg-slate-50/50 hover:bg-slate-100 dark:border-white/[0.06] dark:bg-[#080F1F]/50 dark:hover:bg-white/[0.06]"
                        } ${
                          isToday
                            ? "ring-2 ring-primary dark:ring-[#22D3EE]"
                            : ""
                        }`}
                      >
                        <div className="flex w-full items-start justify-between gap-1">
                          <span
                            className={`text-xs font-bold tabular-nums ${
                              primaryHoliday || preset
                                ? "text-primary dark:text-[#22D3EE]"
                                : isWeekend
                                  ? "text-rose-400/80"
                                  : "text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            {khmerCalendar ? toKhmerNumber(day) : day}
                          </span>
                          {lunar && (
                            <span
                              className={`text-right text-[10px] leading-tight ${
                                lunar.isSilaDay
                                  ? "font-semibold text-amber-600 dark:text-amber-300"
                                  : lunar.isKoarDay
                                    ? "font-medium text-slate-500 dark:text-slate-300"
                                    : "text-slate-400 dark:text-slate-400"
                              }`}
                            >
                              {lunar.isWaxing && lunar.day === 1
                                ? lunar.monthName
                                : lunar.phaseLabel}
                              {lunar.isSilaDay
                                ? " ☸"
                                : lunar.isKoarDay
                                  ? " · ថ្ងៃកោរ"
                                  : ""}
                            </span>
                          )}
                        </div>
                        {dayHolidays.length > 0 ? (
                          <div className="w-full space-y-1">
                            {dayHolidays.map((h) => (
                              <span
                                key={h.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDateSelect(dateStr, h);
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
                        {dayEvents.length > 0 && (
                          <div className="w-full space-y-1">
                            {dayEvents.map((ev) => (
                              <span
                                key={ev.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectEvent?.(ev);
                                }}
                                style={{
                                  backgroundColor: ev.color || "#2563EB",
                                }}
                                className="block truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-tight text-white"
                              >
                                {ev.is_all_day
                                  ? ""
                                  : `${formatEventTime(ev).split(" – ")[0]} · `}
                                {ev.title}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
              {renderAgendaList(
                Array.from({ length: daysInMonth }, (_, i) => {
                  const day = i + 1;
                  return {
                    dateStr: `${year}-${pad2(selectedMonth + 1)}-${pad2(day)}`,
                    dayNum: day,
                    dow: (firstDayOfWeek + i) % 7,
                  };
                }),
                "month",
              )}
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
                            ? "text-rose-400/80 dark:text-rose-400/70"
                            : ""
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
                      const dayEvents = eventsByDate.get(dateStr) ?? [];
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
                            [
                              dayHolidays.length > 0
                                ? dayHolidays.map((h) => h.name).join(", ")
                                : preset?.name,
                              dayEvents.length > 0
                                ? `Events: ${dayEvents.map((ev) => ev.title).join(", ")}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(" · ") ||
                            `${dateStr} — Click to add Company Event or Holiday`
                          }
                          onClick={() =>
                            handleDateSelect(dateStr, holiday, preset)
                          }
                          className={`relative flex h-7 w-full items-center justify-center rounded-lg text-[11px] tabular-nums transition ${
                            holiday
                              ? TYPE_CELL_STYLE[holiday.holiday_type]
                              : preset
                                ? "border border-dashed border-primary/50 bg-primary/10 font-semibold text-primary hover:bg-primary/20 dark:border-[#22D3EE]/50 dark:bg-[#22D3EE]/10 dark:text-[#22D3EE]"
                                : isWeekend
                                  ? "text-rose-400/80 hover:bg-slate-100 dark:text-rose-400/75 dark:hover:bg-white/[0.06]"
                                  : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.08]"
                          } ${
                            isToday
                              ? "ring-2 ring-primary ring-offset-1 ring-offset-white dark:ring-[#22D3EE] dark:ring-offset-[#111C35]"
                              : ""
                          }`}
                        >
                          {khmerCalendar ? toKhmerNumber(day) : day}
                          {dayEvents.length > 0 && (
                            <span
                              className="absolute bottom-0.5 right-0.5 h-1.5 w-1.5 rounded-full"
                              style={{
                                backgroundColor:
                                  dayEvents[0].color || "#2563EB",
                              }}
                            />
                          )}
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
                          handleDateSelect(
                            `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`,
                            item,
                            preset,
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
                              ? "text-slate-700 dark:text-slate-200"
                              : "text-slate-500 italic dark:text-slate-400"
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

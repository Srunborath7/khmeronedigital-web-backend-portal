'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  DataTable,
  TableActionsMenu,
  reorderList,
  type DataTableColumn,
  type TableActionItem,
} from '@/components/ui/DataTable';
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from '@/components/ui/OdooSearchBar';
import { Select } from '@/components/ui/Select';
import { EventFormModal } from '@/features/attendance/components/EventFormModal';
import { YearHolidayCalendar } from '@/features/attendance/components/YearHolidayCalendar';
import {
  eventApi,
  eventTypeApi,
  holidayCalendarApi,
  type EventResponse,
  type EventTypeResponse,
  type HolidayCalendarCreateRequest,
  type HolidayCalendarResponse,
  type HolidayPresetItem,
  type HolidayType,
} from '@/services/attendance';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const HOLIDAY_TYPES: HolidayType[] = ['public', 'company', 'regional'];

const TYPE_BADGE: Record<HolidayType, string> = {
  public:
    'bg-primary/10 text-primary border border-primary/20 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE] dark:border-[#22D3EE]/30',
  company:
    'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  regional:
    'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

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

export default function HolidaysPage() {
  const [holidays, setHolidays] = useState<HolidayCalendarResponse[]>([]);
  const [khmerPresets, setKhmerPresets] = useState<HolidayPresetItem[]>([]);
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [eventTypes, setEventTypes] = useState<EventTypeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dateAction, setDateAction] = useState<{
    dateStr: string;
    existing?: HolidayCalendarResponse;
    preset?: HolidayPresetItem;
  } | null>(null);
  const [eventModalDate, setEventModalDate] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventResponse | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilters, setTypeFilters] = useState<HolidayType[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'name' | 'date' | 'description'; value: string }[]
  >([]);
  const [viewMode, setViewMode] = useState<'week' | 'month' | 'year' | 'list'>('year');
  const [khmerCalendar, setKhmerCalendar] = useState(true);
  const [importingKh, setImportingKh] = useState(false);
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth());
  const [weekStartDate, setWeekStartDate] = useState(() => getSundayStr(new Date()));

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<HolidayCalendarResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  const [name, setName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayType, setHolidayType] = useState<HolidayType>('public');
  const [isPaid, setIsPaid] = useState(true);
  const [isRecurring, setIsRecurring] = useState(false);
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    holidayDate?: string;
  }>({});

  const fetchHolidays = useCallback(async () => {
    const [res, presetsRes, eventsRes, typesRes] = await Promise.all([
      holidayCalendarApi.list({
        limit: 200,
      }),
      holidayCalendarApi.getKhmerPresets(selectedYear).catch(() => ({ data: [] })),
      eventApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      eventTypeApi.list({ limit: 100 }).catch(() => ({ data: [] })),
    ]);
    return {
      holidays: res.data ?? [],
      presets: presetsRes.data ?? [],
      events: eventsRes.data ?? [],
      eventTypes: typesRes.data ?? [],
    };
  }, [selectedYear]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const data = await fetchHolidays();
      setHolidays(data.holidays);
      setKhmerPresets(data.presets);
      setEvents(data.events);
      setEventTypes(data.eventTypes);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load holidays.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchHolidays]);

  useEffect(() => {
    let active = true;
    fetchHolidays()
      .then((data) => {
        if (!active) return;
        setHolidays(data.holidays);
        setKhmerPresets(data.presets);
        setEvents(data.events);
        setEventTypes(data.eventTypes);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load holidays.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchHolidays]);

  const yearOptions = useMemo(() => {
    const start = Math.min(2020, selectedYear - 5);
    const end = Math.max(2035, selectedYear + 5);
    return Array.from({ length: end - start + 1 }, (_, i) => {
      const y = String(start + i);
      return { value: y, label: y };
    });
  }, [selectedYear]);

  const filteredHolidays = useMemo(() => {
    const q = search.trim().toLowerCase();
    return holidays.filter((h) => {
      const matchesYear =
        viewMode !== 'list' ||
        h.is_recurring ||
        h.holiday_date.startsWith(`${selectedYear}-`);
      if (!matchesYear) return false;
      if (typeFilters.length > 0 && !typeFilters.includes(h.holiday_type)) {
        return false;
      }
      for (const tok of searchTokens) {
        const tv = tok.value.toLowerCase();
        if (tok.field === 'name' && !h.name.toLowerCase().includes(tv)) return false;
        if (tok.field === 'date' && !h.holiday_date.includes(tv)) return false;
        if (
          tok.field === 'description' &&
          !(h.description ?? '').toLowerCase().includes(tv)
        ) {
          return false;
        }
        if (
          tok.field === 'all' &&
          !(
            h.name.toLowerCase().includes(tv) ||
            h.holiday_date.includes(tv) ||
            (h.description ?? '').toLowerCase().includes(tv)
          )
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.holiday_date.includes(q) ||
        (h.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [holidays, search, typeFilters, searchTokens, viewMode, selectedYear]);

  const holidayFacets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const ht of typeFilters) {
      list.push({
        id: `type-${ht}`,
        category: 'Type',
        label: ht.charAt(0).toUpperCase() + ht.slice(1),
        group: 'filter',
        onRemove: () => setTypeFilters((prev) => prev.filter((x) => x !== ht)),
      });
    }
    for (const tok of searchTokens) {
      const fieldLabel =
        tok.field === 'all'
          ? 'Search'
          : tok.field.charAt(0).toUpperCase() + tok.field.slice(1);
      list.push({
        id: tok.id,
        category: fieldLabel,
        label: tok.value,
        group: 'search',
        onRemove: () =>
          setSearchTokens((prev) => prev.filter((x) => x.id !== tok.id)),
      });
    }
    return list;
  }, [typeFilters, searchTokens]);

  const holidayFilterSections: SearchFilterSection[] = useMemo(
    () => [
      {
        title: 'Holiday Type',
        options: HOLIDAY_TYPES.map((t) => ({
          id: t,
          label: t.charAt(0).toUpperCase() + t.slice(1),
          active: typeFilters.includes(t),
          onToggle: () =>
            setTypeFilters((prev) =>
              prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
            ),
        })),
      },
    ],
    [typeFilters]
  );

  const holidayFieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'name' | 'date' | 'description') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'name', label: 'Holiday Name', onSelect: () => addToken('name') },
      { key: 'date', label: 'Date (YYYY-MM-DD)', onSelect: () => addToken('date') },
      { key: 'description', label: 'Description', onSelect: () => addToken('description') },
    ];
  }, [search]);

  function shiftWeek(deltaDays: number) {
    const [y, m, d] = weekStartDate.split('-').map(Number);
    const next = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
    const pad = (n: number) => String(n).padStart(2, '0');
    const nextStr = `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
    setWeekStartDate(nextStr);
    setSelectedYear(next.getUTCFullYear());
    setSelectedMonth(next.getUTCMonth());
  }

  function openCreate(prefillDate?: string, preset?: HolidayPresetItem) {
    setEditing(null);
    setName(preset?.name ?? '');
    setHolidayDate(prefillDate ?? preset?.holiday_date ?? '');
    setHolidayType(preset?.holiday_type ?? 'public');
    setIsPaid(preset?.is_paid ?? true);
    setIsRecurring(preset?.is_recurring ?? false);
    setDescription('');
    setFieldErrors({});
    setShowForm(true);
  }

  function openEdit(item: HolidayCalendarResponse) {
    setEditing(item);
    setName(item.name);
    setHolidayDate(item.holiday_date);
    setHolidayType(item.holiday_type);
    setIsPaid(item.is_paid);
    setIsRecurring(item.is_recurring);
    setDescription(item.description ?? '');
    setFieldErrors({});
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: { name?: string; holidayDate?: string } = {};
    if (!name.trim()) errs.name = 'Required';
    if (!holidayDate) {
      errs.holidayDate = 'Required';
    } else {
      const duplicate = holidays.find(
        (h) => h.holiday_date === holidayDate && h.id !== editing?.id
      );
      if (duplicate) {
        errs.holidayDate = `Already used by "${duplicate.name}"`;
      }
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    const payload: HolidayCalendarCreateRequest = {
      name: name.trim(),
      holiday_date: holidayDate,
      holiday_type: holidayType,
      is_paid: isPaid,
      is_recurring: isRecurring,
      description: description.trim() || null,
    };

    try {
      if (editing) {
        await holidayCalendarApi.update(editing.id, payload);
        toast.success('Holiday updated', payload.name);
      } else {
        await holidayCalendarApi.create(payload);
        toast.success('Holiday created', payload.name);
      }
      setShowForm(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save holiday.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSelected() {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map((id) => holidayCalendarApi.remove(id))
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(
          'Holidays deleted',
          `${succeeded} holiday${succeeded > 1 ? 's' : ''} deleted.`
        );
      }
      if (failed > 0) {
        toast.error(
          'Some deletes failed',
          `${failed} holiday${failed > 1 ? 's' : ''} could not be deleted.`
        );
      }
      await reload();
    } finally {
      setActing(false);
    }
  }

  const tableActions: TableActionItem[] = [
    ...(selectedIds.length === 1
      ? [
          {
            label: 'Edit',
            onClick: () => {
              const target = holidays.find((h) => h.id === selectedIds[0]);
              if (target) openEdit(target);
            },
          },
        ]
      : []),
    {
      label: selectedIds.length > 1 ? `Delete (${selectedIds.length})` : 'Delete',
      destructive: true,
      disabled: acting,
      onClick: handleDeleteSelected,
    },
  ];

  const columns: DataTableColumn<HolidayCalendarResponse>[] = [
    {
      key: 'holiday',
      header: 'Holiday',
      render: (item) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
            {item.name}
          </div>
          {item.description && (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {item.description}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      className: 'font-mono text-xs text-slate-700 dark:text-slate-300',
      render: (item) => item.holiday_date,
    },
    {
      key: 'type',
      header: 'Type',
      render: (item) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
            TYPE_BADGE[item.holiday_type]
          }`}
        >
          {item.holiday_type}
        </span>
      ),
    },
    {
      key: 'paid',
      header: 'Paid',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (item) => (item.is_paid ? 'Yes' : 'No'),
    },
    {
      key: 'recurring',
      header: 'Recurring',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (item) => (item.is_recurring ? 'Annual' : 'One-time'),
    },
  ];

  async function handleImportCambodiaHolidays() {
    setImportingKh(true);
    try {
      const res = await holidayCalendarApi.importKhmer(selectedYear);
      const createdCount = res.data?.length ?? 0;
      if (createdCount > 0) {
        toast.success(
          'Cambodia holidays loaded',
          `Imported ${createdCount} holidays for ${selectedYear}.`
        );
        await reload();
      } else {
        toast.info(
          'Already up to date',
          `All Cambodia preset holidays for ${selectedYear} already exist.`
        );
      }
    } catch (err) {
      toast.error(
        'Import failed',
        err instanceof ApiError ? err.message : 'Unable to load Cambodia holidays.'
      );
    } finally {
      setImportingKh(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Holiday Calendar
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Manage public, company, and regional holidays for attendance evaluation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleImportCambodiaHolidays}
            disabled={importingKh}
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
          >
            {importingKh ? 'Loading...' : `Load KH Holidays (${selectedYear})`}
          </button>
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Odoo-style Control Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs xl:flex-row xl:items-center xl:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Left: Add + Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openCreate()}
            className="inline-flex h-9 items-center rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Holiday
          </button>
          <TableActionsMenu
            selectedCount={selectedIds.length}
            actions={tableActions}
            onClear={() => setSelectedIds([])}
            disabled={acting}
          />
        </div>

        {/* Center: Odoo Search Bar */}
        <div className="w-full min-w-[240px] flex-1 xl:max-w-md">
          <OdooSearchBar
            query={search}
            onQueryChange={setSearch}
            facets={holidayFacets}
            filterSections={holidayFilterSections}
            fieldSuggestions={holidayFieldSuggestions}
            onClearAll={() => {
              setSearch('');
              setTypeFilters([]);
              setSearchTokens([]);
            }}
            placeholder="Search holidays by name, date, or description..."
          />
        </div>

        {/* Right: Calendar Navigation + Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2">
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

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-white/[0.08] dark:bg-[#080F1F]">
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'week'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
              }`}
            >
              Week
            </button>
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'month'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('year')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'year'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
              }`}
            >
              Year
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'list'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
              }`}
            >
              List
            </button>
          </div>

          {viewMode !== 'list' && (
            <button
              type="button"
              onClick={() => setKhmerCalendar((v) => !v)}
              className={`inline-flex h-9 items-center rounded-xl border px-3 text-xs font-medium transition ${
                khmerCalendar
                  ? 'border-primary/40 bg-primary/10 text-primary dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]'
              }`}
            >
              {khmerCalendar ? 'ខ្មែរ + EN' : 'EN Only'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowForm(false)}
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {editing ? 'Edit Holiday' : 'Add Holiday'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fields marked with * are required.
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
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Holiday'}
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                className={`block text-xs font-medium ${
                  fieldErrors.name
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Holiday Name *
                {fieldErrors.name && (
                  <span className="ml-1.5 font-normal">({fieldErrors.name})</span>
                )}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) {
                    setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                placeholder="Khmer New Year (Day 1)"
                className={`${INPUT_CLASS} ${
                  fieldErrors.name
                    ? 'border-rose-400 focus:border-rose-500 dark:border-rose-500/60'
                    : ''
                }`}
              />
            </div>

            <div className="space-y-1.5">
              <label
                className={`block text-xs font-medium ${
                  fieldErrors.holidayDate
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Date *
                {fieldErrors.holidayDate && (
                  <span className="ml-1.5 font-normal">
                    ({fieldErrors.holidayDate})
                  </span>
                )}
              </label>
              <input
                type="date"
                value={holidayDate}
                onChange={(e) => {
                  setHolidayDate(e.target.value);
                  if (fieldErrors.holidayDate) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      holidayDate: undefined,
                    }));
                  }
                }}
                className={`${INPUT_CLASS} ${
                  fieldErrors.holidayDate
                    ? 'border-rose-400 focus:border-rose-500 dark:border-rose-500/60'
                    : ''
                }`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Type
              </label>
              <Select
                ariaLabel="Holiday type"
                value={holidayType}
                onChange={(val) => setHolidayType(val as HolidayType)}
                capitalize
                options={HOLIDAY_TYPES.map((t) => ({ value: t, label: t }))}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isPaid}
                onChange={(e) => setIsPaid(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              Paid holiday
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              Recurring annually (same month &amp; day every year)
            </label>
          </div>
          </form>
        </div>
      )}

      {viewMode !== 'list' ? (
        <YearHolidayCalendar
          year={selectedYear}
          viewMode={viewMode}
          selectedMonth={viewMode === 'month' ? selectedMonth : null}
          weekStartDate={weekStartDate}
          holidays={filteredHolidays}
          events={events}
          khmerPresets={khmerPresets}
          khmerCalendar={khmerCalendar}
          onSelectDate={(dateStr, existing, preset) => {
            setDateAction({ dateStr, existing, preset });
          }}
          onSelectEvent={(ev) => {
            setEventModalDate(null);
            setEditingEvent(ev);
          }}
        />
      ) : (
        /* Holidays Table */
        <DataTable
          rows={filteredHolidays}
          columns={columns}
          loading={loading}
          loadingText="Loading holidays..."
          emptyText='No holidays found. Click "+ Add Holiday" to create one.'
          selectedIds={selectedIds}
          onSelectedIdsChange={setSelectedIds}
          onRowClick={openEdit}
          onReorder={(fromId, toId) =>
            setHolidays((prev) => reorderList(prev, fromId, toId))
          }
        />
      )}
      {/* Date Action Chooser Modal: Add Company Event or Add/Edit Holiday */}
      {dateAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setDateAction(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Select Action
                </h2>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {dateAction.dateStr}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDateAction(null)}
                className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.06]"
              >
                Close
              </button>
            </div>

            <div className="grid gap-3">
              <button
                type="button"
                onClick={() => {
                  const d = dateAction.dateStr;
                  setDateAction(null);
                  setEditingEvent(null);
                  setEventModalDate(d);
                }}
                className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-left transition hover:border-primary/40 hover:bg-primary/5 dark:border-white/[0.08] dark:bg-[#080F1F]/70 dark:hover:border-[#22D3EE]/40 dark:hover:bg-[#22D3EE]/10"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18M12 14v4M10 16h4" />
                  </svg>
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Add Company Event
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Schedule a meeting, training, or company activity on this date.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  const { dateStr, existing, preset } = dateAction;
                  setDateAction(null);
                  if (existing) openEdit(existing);
                  else openCreate(dateStr, preset);
                }}
                className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-left transition hover:border-emerald-500/40 hover:bg-emerald-50/60 dark:border-white/[0.08] dark:bg-[#080F1F]/70 dark:hover:border-emerald-400/40 dark:hover:bg-emerald-500/10"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                  </svg>
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {dateAction.existing
                      ? `Edit Holiday: ${dateAction.existing.name}`
                      : dateAction.preset
                        ? `Add Holiday: ${dateAction.preset.name}`
                        : 'Add Holiday'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {dateAction.existing
                      ? 'Update or review the existing holiday on this date.'
                      : 'Create a public, company, or regional holiday on this date.'}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Company Event Create / Edit Modal */}
      {(eventModalDate !== null || editingEvent !== null) && (
        <EventFormModal
          editing={editingEvent}
          initialDate={eventModalDate ?? undefined}
          eventTypes={eventTypes}
          onEventTypesChange={setEventTypes}
          onClose={() => {
            setEventModalDate(null);
            setEditingEvent(null);
          }}
          onSaved={reload}
        />
      )}
    </div>
  );
}

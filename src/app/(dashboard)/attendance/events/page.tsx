'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ColumnVisibilityMenu } from '@/components/ui/DataTable';
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from '@/components/ui/OdooSearchBar';
import { EventFormModal } from '@/features/attendance/components/EventFormModal';
import {
  eventApi,
  eventTypeApi,
  type EventResponse,
  type EventTypeResponse,
} from '@/services/attendance';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const SORT_LABELS = {
  default: 'Default',
  date_asc: 'Start Date (Soonest)',
  date_desc: 'Start Date (Latest)',
  title_asc: 'Title (A–Z)',
} as const;

function formatDateTimeRange(startIso: string, endIso: string, allDay: boolean): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (allDay) {
    return `${start.toLocaleDateString()} (All day)`;
  }
  const sameDay = start.toDateString() === end.toDateString();
  if (sameDay) {
    return `${start.toLocaleDateString()} · ${start.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })} – ${end.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  }
  return `${start.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })} → ${end.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export default function EventsPage() {
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [eventTypes, setEventTypes] = useState<EventTypeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowTs] = useState(() => Date.now());

  const [search, setSearch] = useState('');
  const [typeFilters, setTypeFilters] = useState<string[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'title' | 'location' | 'type'; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<'none' | 'type' | 'all_day'>('none');
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);

  // Modal & Selection
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<EventResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState<keyof typeof SORT_LABELS>('default');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [visibleCols, setVisibleCols] = useState<string[]>([
    'event',
    'type',
    'schedule',
    'location',
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setActionsOpen(false);
      }
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchEventsData = useCallback(async () => {
    const [eventsRes, typesRes] = await Promise.all([
      eventApi.list({ limit: 200 }),
      eventTypeApi.list({ limit: 100 }).catch(() => ({ data: [] })),
    ]);
    return {
      events: eventsRes.data ?? [],
      types: typesRes.data ?? [],
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const data = await fetchEventsData();
      setEvents(data.events);
      setEventTypes(data.types);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, [fetchEventsData]);

  useEffect(() => {
    let active = true;
    fetchEventsData()
      .then((data) => {
        if (!active) return;
        setEvents(data.events);
        setEventTypes(data.types);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load events.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchEventsData]);

  const eventTypeMap = useMemo(
    () => new Map(eventTypes.map((t) => [t.id, t])),
    [eventTypes]
  );

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = events.filter((ev) => {
      if (typeFilters.length > 0) {
        if (!ev.event_type_id || !typeFilters.includes(ev.event_type_id)) {
          return false;
        }
      }
      const typeName = (ev.event_type?.name ?? '').toLowerCase();
      for (const tok of searchTokens) {
        const tv = tok.value.toLowerCase();
        if (tok.field === 'title' && !ev.title.toLowerCase().includes(tv)) return false;
        if (tok.field === 'location' && !(ev.location ?? '').toLowerCase().includes(tv)) return false;
        if (tok.field === 'type' && !typeName.includes(tv)) return false;
        if (
          tok.field === 'all' &&
          !(
            ev.title.toLowerCase().includes(tv) ||
            (ev.location ?? '').toLowerCase().includes(tv) ||
            (ev.description ?? '').toLowerCase().includes(tv) ||
            typeName.includes(tv)
          )
        ) {
          return false;
        }
      }
      if (q) {
        const matchQ =
          ev.title.toLowerCase().includes(q) ||
          (ev.location ?? '').toLowerCase().includes(q) ||
          (ev.description ?? '').toLowerCase().includes(q) ||
          typeName.includes(q);
        if (!matchQ) return false;
      }
      return true;
    });

    if (sortBy === 'default') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return a.start_at.localeCompare(b.start_at);
      if (sortBy === 'date_desc') return b.start_at.localeCompare(a.start_at);
      return a.title.localeCompare(b.title);
    });
  }, [events, search, typeFilters, searchTokens, sortBy]);

  const groupedEvents = useMemo(() => {
    if (groupBy === 'none') {
      return [{ key: 'all', label: '', items: filteredEvents }];
    }
    const groups = new Map<string, { label: string; items: EventResponse[] }>();
    for (const ev of filteredEvents) {
      let key = 'other';
      let label = 'Other';
      if (groupBy === 'type') {
        key = ev.event_type_id || 'none';
        label = ev.event_type?.name || 'Uncategorized';
      } else if (groupBy === 'all_day') {
        key = ev.is_all_day ? 'all_day' : 'timed';
        label = ev.is_all_day ? 'All Day' : 'Timed Events';
      }
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(ev);
      } else {
        groups.set(key, { label, items: [ev] });
      }
    }
    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      label: val.label,
      items: val.items,
    }));
  }, [filteredEvents, groupBy]);

  const upcomingCount = useMemo(
    () => events.filter((ev) => new Date(ev.end_at).getTime() >= nowTs).length,
    [events, nowTs]
  );

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const tid of typeFilters) {
      list.push({
        id: `type-${tid}`,
        category: 'Type',
        label: eventTypeMap.get(tid)?.name ?? tid,
        group: 'filter',
        onRemove: () => setTypeFilters((prev) => prev.filter((x) => x !== tid)),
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
    if (groupBy !== 'none') {
      list.push({
        id: 'groupby',
        category: 'Group',
        label: groupBy === 'type' ? 'Event Type' : 'Schedule Mode',
        group: 'groupby',
        onRemove: () => {
          setGroupBy('none');
          setCollapsedGroups([]);
        },
      });
    }
    return list;
  }, [typeFilters, eventTypeMap, searchTokens, groupBy]);

  const filterSections: SearchFilterSection[] = useMemo(
    () =>
      eventTypes.length > 0
        ? [
            {
              title: 'Event Type',
              options: eventTypes.map((t) => ({
                id: t.id,
                label: t.name,
                active: typeFilters.includes(t.id),
                onToggle: () =>
                  setTypeFilters((prev) =>
                    prev.includes(t.id)
                      ? prev.filter((x) => x !== t.id)
                      : [...prev, t.id]
                  ),
              })),
            },
          ]
        : [],
    [eventTypes, typeFilters]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'title' | 'location' | 'type') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'title', label: 'Title', onSelect: () => addToken('title') },
      { key: 'location', label: 'Location', onSelect: () => addToken('location') },
      { key: 'type', label: 'Event Type', onSelect: () => addToken('type') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setTypeFilters([]);
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  const allSelected =
    filteredEvents.length > 0 &&
    filteredEvents.every((ev) => selectedIds.includes(ev.id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredEvents.map((ev) => ev.id));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setEvents((prev) => {
      const fromIndex = prev.findIndex((item) => item.id === fromId);
      const toIndex = prev.findIndex((item) => item.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  function toggleGroupCollapsed(key: string) {
    setCollapsedGroups((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function openCreate() {
    setEditing(null);
    setShowModal(true);
  }

  function openEdit(ev: EventResponse) {
    setEditing(ev);
    setShowModal(true);
  }

  async function handleDeleteSelected() {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map((id) => eventApi.remove(id))
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(
          'Events deleted',
          `${succeeded} event${succeeded > 1 ? 's' : ''} deleted.`
        );
      }
      if (failed > 0) {
        toast.error(
          'Some deletes failed',
          `${failed} event${failed > 1 ? 's' : ''} could not be deleted.`
        );
      }
      await reload();
    } finally {
      setActing(false);
    }
  }

  function handleExportCsv() {
    if (filteredEvents.length === 0) return;
    const headers = ['Title', 'Type', 'Schedule', 'Location', 'Description'];
    const rows = filteredEvents.map((ev) => [
      ev.title,
      ev.event_type?.name ?? '',
      formatDateTimeRange(ev.start_at, ev.end_at, ev.is_all_day),
      ev.location ?? '',
      ev.description ?? '',
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'company-events.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const visibleColCount =
    1 + ['event', 'type', 'schedule', 'location'].filter((k) => showCol(k)).length;

  function renderEventRow(ev: EventResponse) {
    const isSelected = selectedIds.includes(ev.id);
    const isDragged = draggedId === ev.id;
    const isDragOver = dragOverId === ev.id && draggedId !== ev.id;

    return (
      <tr
        key={ev.id}
        draggable
        onDragStart={() => setDraggedId(ev.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== ev.id) setDragOverId(ev.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, ev.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => openEdit(ev)}
        className={`cursor-pointer transition ${isDragged ? 'opacity-50' : ''} ${
          isDragOver
            ? 'bg-primary/10 ring-2 ring-inset ring-primary/50 dark:bg-[#22D3EE]/15 dark:ring-[#22D3EE]/50'
            : isSelected
              ? 'bg-primary/5 dark:bg-[#22D3EE]/10'
              : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.03]'
        }`}
      >
        <td className="w-16 px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label={`Select event ${ev.title}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(ev.id)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
            <span
              title="Drag to reorder"
              className="cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="9" cy="6" r="1.5" />
                <circle cx="15" cy="6" r="1.5" />
                <circle cx="9" cy="12" r="1.5" />
                <circle cx="15" cy="12" r="1.5" />
                <circle cx="9" cy="18" r="1.5" />
                <circle cx="15" cy="18" r="1.5" />
              </svg>
            </span>
          </div>
        </td>
        {showCol('event') && (
          <td className="px-5 py-3.5">
            <div className="flex items-start gap-3">
              <span
                className="mt-1 h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: ev.color || '#2563EB' }}
              />
              <div className="min-w-0">
                <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                  {ev.title}
                </div>
                {ev.description && (
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {ev.description}
                  </div>
                )}
              </div>
            </div>
          </td>
        )}
        {showCol('type') && (
          <td className="px-5 py-3.5">
            {ev.event_type ? (
              <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                {ev.event_type.name}
              </span>
            ) : (
              <span className="text-xs text-slate-400">—</span>
            )}
          </td>
        )}
        {showCol('schedule') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {formatDateTimeRange(ev.start_at, ev.end_at, ev.is_all_day)}
          </td>
        )}
        {showCol('location') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {ev.location ?? '—'}
          </td>
        )}
      </tr>
    );
  }

  function renderEventCard(ev: EventResponse) {
    const isSelected = selectedIds.includes(ev.id);
    const isDragged = draggedId === ev.id;
    const isDragOver = dragOverId === ev.id && draggedId !== ev.id;

    return (
      <div
        key={ev.id}
        draggable
        onDragStart={() => setDraggedId(ev.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== ev.id) setDragOverId(ev.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, ev.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => openEdit(ev)}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-4 shadow-2xs transition hover:shadow-md ${
          isDragged ? 'opacity-50' : ''
        } ${
          isDragOver
            ? 'border-primary ring-2 ring-primary/40 dark:border-[#22D3EE] dark:ring-[#22D3EE]/40'
            : isSelected
              ? 'border-primary bg-primary/5 dark:border-[#22D3EE] dark:bg-[#22D3EE]/10'
              : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-cyan-500/35'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: ev.color || '#2563EB' }}
              />
              {ev.event_type && (
                <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                  {ev.event_type.name}
                </span>
              )}
            </div>
            <h3 className="mt-2 truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {ev.title}
            </h3>
            {ev.description && (
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                {ev.description}
              </p>
            )}
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <input
              type="checkbox"
              aria-label={`Select event ${ev.title}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(ev.id)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
          <span className="truncate">
            {formatDateTimeRange(ev.start_at, ev.end_at, ev.is_all_day)}
          </span>
          {ev.location && <span className="truncate">{ev.location}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Company Events
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Schedule meetings, trainings, and company-wide events.
        </p>
      </div>

      {/* Odoo-style Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Left: Add + Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Event
          </button>

          {selectedIds.length > 0 && (
            <div ref={actionsRef} className="relative">
              <button
                type="button"
                disabled={acting}
                onClick={() => setActionsOpen((o) => !o)}
                aria-expanded={actionsOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
              >
                <span>Actions ({selectedIds.length})</span>
                <svg
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    actionsOpen ? 'rotate-180' : ''
                  }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {actionsOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full z-40 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]"
                >
                  {selectedIds.length === 1 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActionsOpen(false);
                        const target = events.find((ev) => ev.id === selectedIds[0]);
                        if (target) openEdit(target);
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                    >
                      Edit Event
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={acting}
                    onClick={() => {
                      setActionsOpen(false);
                      handleDeleteSelected();
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    Delete Selected
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-white/[0.08]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsOpen(false);
                      setSelectedIds([]);
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.06]"
                  >
                    Clear Selection
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center: Odoo Search Bar */}
        <div className="w-full min-w-[260px] flex-1 lg:max-w-xl">
          <OdooSearchBar
            query={search}
            onQueryChange={setSearch}
            facets={facets}
            filterSections={filterSections}
            groupByOptions={[
              {
                id: 'type',
                label: 'Event Type',
                active: groupBy === 'type',
                onToggle: () => {
                  setGroupBy((g) => (g === 'type' ? 'none' : 'type'));
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'all_day',
                label: 'Schedule Mode',
                active: groupBy === 'all_day',
                onToggle: () => {
                  setGroupBy((g) => (g === 'all_day' ? 'none' : 'all_day'));
                  setCollapsedGroups([]);
                },
              },
            ]}
            fieldSuggestions={fieldSuggestions}
            onClearAll={clearAllSearch}
            placeholder="Search events by title, location, or type..."
          />
        </div>

        {/* Right: Export + Sort + Icon View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredEvents.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]"
          >
            <svg className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Export</span>
          </button>

          <div ref={sortRef} className="relative">
            <button
              type="button"
              onClick={() => setSortOpen((o) => !o)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]"
            >
              <svg className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="m3 16 4 4 4-4" />
                <path d="M7 20V4" />
                <path d="m21 8-4-4-4 4" />
                <path d="M17 4v16" />
              </svg>
              <span>Sort: {SORT_LABELS[sortBy]}</span>
            </button>
            {sortOpen && (
              <div className="absolute right-0 top-full z-40 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
                {(Object.keys(SORT_LABELS) as (keyof typeof SORT_LABELS)[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSortBy(key);
                      setSortOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                      sortBy === key
                        ? 'bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>{SORT_LABELS[key]}</span>
                    {sortBy === key && <span>✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="inline-flex h-9 items-center overflow-hidden rounded-xl border border-slate-200 bg-white p-0.5 dark:border-white/[0.1] dark:bg-[#080F1F]">
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                viewMode === 'list'
                  ? 'bg-primary text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Kanban view"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                viewMode === 'kanban'
                  ? 'bg-primary text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-[#06B6D4]/15 dark:text-[#22D3EE]">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Events
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {events.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Upcoming
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {upcomingCount}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.42 0l8.58-8.58a1 1 0 0 0 0-1.42L12 2Z" />
              <path d="M7 7h.01" />
            </svg>
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Event Types
            </p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {eventTypes.length}
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
          Loading events...
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
          No events found. Click &quot;+ Add Event&quot; to create one.
        </div>
      ) : (
        <>
          {viewMode === 'list' && (
            <div className="hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
                  <th className="w-16 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label="Select all events"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                      />
                      <ColumnVisibilityMenu
                        columns={[
                          { key: 'event', label: 'Event' },
                          { key: 'type', label: 'Type' },
                          { key: 'schedule', label: 'Schedule' },
                          { key: 'location', label: 'Location' },
                        ]}
                        visibleKeys={visibleCols}
                        onChange={setVisibleCols}
                      />
                    </div>
                  </th>
                  {showCol('event') && <th className="px-5 py-3.5">Event</th>}
                  {showCol('type') && <th className="px-5 py-3.5">Type</th>}
                  {showCol('schedule') && <th className="px-5 py-3.5">Schedule</th>}
                  {showCol('location') && <th className="px-5 py-3.5">Location</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {groupBy === 'none'
                  ? filteredEvents.map((ev) => renderEventRow(ev))
                  : groupedEvents.map((group) => {
                      const isCollapsed = collapsedGroups.includes(group.key);
                      return (
                        <Fragment key={group.key}>
                          <tr
                            onClick={() => toggleGroupCollapsed(group.key)}
                            className="cursor-pointer bg-slate-50/90 hover:bg-slate-100/80 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
                          >
                            <td
                              colSpan={visibleColCount}
                              className="px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-slate-400">
                                  {isCollapsed ? '▶' : '▼'}
                                </span>
                                <span>{group.label}</span>
                                <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                  {group.items.length}
                                </span>
                              </div>
                            </td>
                          </tr>
                          {!isCollapsed &&
                            group.items.map((ev) => renderEventRow(ev))}
                        </Fragment>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </div>
          )}
          <div className={viewMode === 'kanban' ? 'space-y-6' : 'space-y-6 lg:hidden'}>
            {groupedEvents.map((group) => (
            <div key={group.key} className="space-y-3">
              {groupBy !== 'none' && (
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {group.label}
                  </h2>
                  <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    {group.items.length}
                  </span>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((ev) => renderEventCard(ev))}
              </div>
            </div>
          ))}
          </div>
        </>
      )}

      {/* Add / Edit Event Modal */}
      {showModal && (
        <EventFormModal
          editing={editing}
          eventTypes={eventTypes}
          onEventTypesChange={setEventTypes}
          onClose={() => setShowModal(false)}
          onSaved={reload}
        />
      )}
    </div>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Select } from '@/components/ui/Select';
import { EventFormModal } from '@/features/attendance/components/EventFormModal';
import {
  eventApi,
  eventTypeApi,
  type EventResponse,
  type EventTypeResponse,
} from '@/services/attendance';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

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
  const [typeFilter, setTypeFilter] = useState<string>('all');

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<EventResponse | null>(null);

  const fetchEventsData = useCallback(async () => {
    const [eventsRes, typesRes] = await Promise.all([
      eventApi.list({
        limit: 200,
        event_type_id: typeFilter === 'all' ? undefined : typeFilter,
      }),
      eventTypeApi.list({ limit: 100 }).catch(() => ({ data: [] })),
    ]);
    return {
      events: eventsRes.data ?? [],
      types: typesRes.data ?? [],
    };
  }, [typeFilter]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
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

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        (ev.location ?? '').toLowerCase().includes(q) ||
        (ev.description ?? '').toLowerCase().includes(q) ||
        (ev.event_type?.name ?? '').toLowerCase().includes(q)
    );
  }, [events, search]);

  const upcomingCount = useMemo(
    () => events.filter((ev) => new Date(ev.end_at).getTime() >= nowTs).length,
    [events, nowTs]
  );

  function openCreate() {
    setEditing(null);
    setShowModal(true);
  }

  function openEdit(ev: EventResponse) {
    setEditing(ev);
    setShowModal(true);
  }

  async function handleDelete(ev: EventResponse) {
    try {
      await eventApi.remove(ev.id);
      toast.success('Event deleted', ev.title);
      await reload();
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete event.'
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Company Events
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Schedule meetings, trainings, and company-wide events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Event
          </button>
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

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search events by title, location, or type..."
          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />
        <div className="w-52">
          <Select
            ariaLabel="Filter by event type"
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'all', label: 'All event types' },
              ...eventTypes.map((t) => ({ value: t.id, label: t.name })),
            ]}
          />
        </div>
      </div>

      {/* Events Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm dark:divide-white/[0.08]">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#080F1F]/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Type</th>
                <th className="px-5 py-3.5">Schedule</th>
                <th className="px-5 py-3.5">Location</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Loading events...
                  </td>
                </tr>
              ) : filteredEvents.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No events found. Click &quot;+ Add Event&quot; to create one.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => (
                  <tr
                    key={ev.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                  >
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
                    <td className="px-5 py-3.5">
                      {ev.event_type ? (
                        <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                          {ev.event_type.name}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                      {formatDateTimeRange(ev.start_at, ev.end_at, ev.is_all_day)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                      {ev.location ?? '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(ev)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.06]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ev)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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

'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Select } from '@/components/ui/Select';
import {
  eventApi,
  eventTypeApi,
  type EventCreateRequest,
  type EventResponse,
  type EventTypeResponse,
} from '@/services/attendance';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const EVENT_COLORS = [
  '#2563EB',
  '#06B6D4',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
];

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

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

  // Modal & Form
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<EventResponse | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [eventTypeId, setEventTypeId] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [isAllDay, setIsAllDay] = useState(false);
  const [color, setColor] = useState('#2563EB');
  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    startAt?: string;
    endAt?: string;
  }>({});

  // Inline create event type
  const [showNewType, setShowNewType] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [creatingType, setCreatingType] = useState(false);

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
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
      now.getDate()
    )}`;
    setEditing(null);
    setTitle('');
    setEventTypeId('');
    setLocation('');
    setDescription('');
    setStartAt(`${datePart}T09:00`);
    setEndAt(`${datePart}T10:00`);
    setIsAllDay(false);
    setColor('#2563EB');
    setFieldErrors({});
    setShowNewType(false);
    setShowModal(true);
  }

  function openEdit(ev: EventResponse) {
    setEditing(ev);
    setTitle(ev.title);
    setEventTypeId(ev.event_type_id ?? '');
    setLocation(ev.location ?? '');
    setDescription(ev.description ?? '');
    setStartAt(toLocalDateTimeInput(ev.start_at));
    setEndAt(toLocalDateTimeInput(ev.end_at));
    setIsAllDay(ev.is_all_day);
    setColor(ev.color ?? '#2563EB');
    setFieldErrors({});
    setShowNewType(false);
    setShowModal(true);
  }

  async function handleCreateType() {
    const trimmed = newTypeName.trim();
    if (!trimmed) return;
    setCreatingType(true);
    try {
      const res = await eventTypeApi.create({ name: trimmed });
      if (res.data) {
        setEventTypes((prev) => [...prev, res.data]);
        setEventTypeId(res.data.id);
        toast.success('Event type created', res.data.name);
      }
      setNewTypeName('');
      setShowNewType(false);
    } catch (err) {
      toast.error(
        'Create failed',
        err instanceof ApiError ? err.message : 'Unable to create event type.'
      );
    } finally {
      setCreatingType(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: { title?: string; startAt?: string; endAt?: string } = {};
    if (!title.trim()) errs.title = 'Required';
    if (!startAt) errs.startAt = 'Required';
    if (!endAt) {
      errs.endAt = 'Required';
    } else if (startAt && new Date(endAt) < new Date(startAt)) {
      errs.endAt = 'Must be after start';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    const payload: EventCreateRequest = {
      title: title.trim(),
      event_type_id: eventTypeId || null,
      location: location.trim() || null,
      description: description.trim() || null,
      start_at: new Date(startAt).toISOString(),
      end_at: new Date(endAt).toISOString(),
      is_all_day: isAllDay,
      color,
    };

    try {
      if (editing) {
        await eventApi.update(editing.id, payload);
        toast.success('Event updated', payload.title);
      } else {
        await eventApi.create(payload);
        toast.success('Event created', payload.title);
      }
      setShowModal(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save event.'
      );
    } finally {
      setSaving(false);
    }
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowModal(false)}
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
                  {editing ? 'Edit Event' : 'New Event'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Fields marked with * are required.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.title
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Event Title *
                  {fieldErrors.title && (
                    <span className="ml-1.5 font-normal">({fieldErrors.title})</span>
                  )}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (fieldErrors.title) {
                      setFieldErrors((prev) => ({ ...prev, title: undefined }));
                    }
                  }}
                  placeholder="Q4 Town Hall Meeting"
                  className={`${INPUT_CLASS} ${
                    fieldErrors.title
                      ? 'border-rose-400 focus:border-rose-500 dark:border-rose-500/60'
                      : ''
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Event Type
                </label>
                <div className="flex items-center gap-1.5">
                  <div className="min-w-0 flex-1">
                    <Select
                      ariaLabel="Event Type"
                      value={eventTypeId}
                      onChange={setEventTypeId}
                      placeholder="Select event type"
                      options={[
                        { value: '', label: 'None' },
                        ...eventTypes.map((t) => ({ value: t.id, label: t.name })),
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewType((v) => !v)}
                    title="Create event type"
                    aria-label="Create event type"
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-primary transition hover:border-primary/40 hover:bg-primary/10 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#22D3EE]"
                  >
                    {showNewType ? '×' : '+'}
                  </button>
                </div>

                {showNewType && (
                  <div className="mt-1.5 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-white/[0.08] dark:bg-[#080F1F]">
                    <input
                      type="text"
                      value={newTypeName}
                      onChange={(e) => setNewTypeName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCreateType();
                        }
                      }}
                      placeholder="New event type..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-primary dark:border-white/[0.08] dark:bg-[#111C35] dark:text-[#F1F5F9]"
                    />
                    <button
                      type="button"
                      disabled={creatingType || !newTypeName.trim()}
                      onClick={handleCreateType}
                      className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-50"
                    >
                      {creatingType ? '...' : 'Add'}
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Main Conference Room / Zoom"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.startAt
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Start *
                  {fieldErrors.startAt && (
                    <span className="ml-1.5 font-normal">({fieldErrors.startAt})</span>
                  )}
                </label>
                <input
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => {
                    setStartAt(e.target.value);
                    if (fieldErrors.startAt) {
                      setFieldErrors((prev) => ({ ...prev, startAt: undefined }));
                    }
                  }}
                  className={`${INPUT_CLASS} ${
                    fieldErrors.startAt
                      ? 'border-rose-400 focus:border-rose-500 dark:border-rose-500/60'
                      : ''
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.endAt
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  End *
                  {fieldErrors.endAt && (
                    <span className="ml-1.5 font-normal">({fieldErrors.endAt})</span>
                  )}
                </label>
                <input
                  type="datetime-local"
                  value={endAt}
                  onChange={(e) => {
                    setEndAt(e.target.value);
                    if (fieldErrors.endAt) {
                      setFieldErrors((prev) => ({ ...prev, endAt: undefined }));
                    }
                  }}
                  className={`${INPUT_CLASS} ${
                    fieldErrors.endAt
                      ? 'border-rose-400 focus:border-rose-500 dark:border-rose-500/60'
                      : ''
                  }`}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional event details..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isAllDay}
                    onChange={(e) => setIsAllDay(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  All-day event
                </label>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Color
                  </span>
                  {EVENT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={`Color ${c}`}
                      className={`h-6 w-6 rounded-lg transition ${
                        color === c
                          ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-[#111C35]'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

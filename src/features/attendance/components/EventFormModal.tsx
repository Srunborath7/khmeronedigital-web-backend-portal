'use client';

import { useState, type FormEvent } from 'react';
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

function getDefaultDatePart(initialDate?: string): string {
  if (initialDate) return initialDate;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

interface EventFormModalProps {
  editing?: EventResponse | null;
  initialDate?: string;
  eventTypes: EventTypeResponse[];
  onEventTypesChange: (types: EventTypeResponse[]) => void;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

export function EventFormModal({
  editing = null,
  initialDate,
  eventTypes,
  onEventTypesChange,
  onClose,
  onSaved,
}: EventFormModalProps) {
  const defaultDatePart = getDefaultDatePart(initialDate);

  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(editing?.title ?? '');
  const [eventTypeId, setEventTypeId] = useState(editing?.event_type_id ?? '');
  const [location, setLocation] = useState(editing?.location ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [startAt, setStartAt] = useState(
    editing ? toLocalDateTimeInput(editing.start_at) : `${defaultDatePart}T09:00`
  );
  const [endAt, setEndAt] = useState(
    editing ? toLocalDateTimeInput(editing.end_at) : `${defaultDatePart}T10:00`
  );
  const [isAllDay, setIsAllDay] = useState(editing?.is_all_day ?? false);
  const [color, setColor] = useState(editing?.color ?? '#2563EB');
  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    startAt?: string;
    endAt?: string;
  }>({});

  const [showNewType, setShowNewType] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [creatingType, setCreatingType] = useState(false);

  async function handleCreateType() {
    const trimmed = newTypeName.trim();
    if (!trimmed) return;
    setCreatingType(true);
    try {
      const res = await eventTypeApi.create({ name: trimmed });
      if (res.data) {
        onEventTypesChange([...eventTypes, res.data]);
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
      onClose();
      await onSaved();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save event.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
      onClick={onClose}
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
              {editing ? 'Edit Company Event' : 'New Company Event'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fields marked with * are required.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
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
  );
}

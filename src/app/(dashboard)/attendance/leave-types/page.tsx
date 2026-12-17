'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  leaveTypeApi,
  type LeaveTypeCreateRequest,
  type LeaveTypeResponse,
} from '@/services/attendance';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

export default function LeaveTypesPage() {
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<LeaveTypeResponse | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [defaultDays, setDefaultDays] = useState('18');
  const [isPaid, setIsPaid] = useState(true);
  const [requiresAttachment, setRequiresAttachment] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    defaultDays?: string;
  }>({});

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await leaveTypeApi.list({ limit: 200 });
      setLeaveTypes(res.data ?? []);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load leave types.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return leaveTypes;
    return leaveTypes.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.description ?? '').toLowerCase().includes(q)
    );
  }, [leaveTypes, search]);

  function openCreate() {
    setEditing(null);
    setName('');
    setDescription('');
    setDefaultDays('18');
    setIsPaid(true);
    setRequiresAttachment(false);
    setIsActive(true);
    setFieldErrors({});
    setShowModal(true);
  }

  function openEdit(item: LeaveTypeResponse) {
    setEditing(item);
    setName(item.name);
    setDescription(item.description ?? '');
    setDefaultDays(String(item.default_days_per_year));
    setIsPaid(item.is_paid);
    setRequiresAttachment(item.requires_attachment);
    setIsActive(item.is_active);
    setFieldErrors({});
    setShowModal(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (!name.trim()) errs.name = 'Required';
    const parsedDays = Number(defaultDays);
    if (Number.isNaN(parsedDays) || parsedDays < 0 || parsedDays > 366) {
      errs.defaultDays = 'Must be 0–366';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    const payload: LeaveTypeCreateRequest = {
      name: name.trim(),
      description: description.trim() || null,
      default_days_per_year: parsedDays,
      is_paid: isPaid,
      requires_attachment: requiresAttachment,
      is_active: isActive,
    };

    try {
      if (editing) {
        await leaveTypeApi.update(editing.id, payload);
        toast.success('Leave type updated', payload.name);
      } else {
        await leaveTypeApi.create(payload);
        toast.success('Leave type created', payload.name);
      }
      setShowModal(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save leave type.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: LeaveTypeResponse) {
    try {
      await leaveTypeApi.remove(item.id);
      toast.success('Leave type deleted', item.name);
      await reload();
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete leave type.'
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Leave Types
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configure leave policies, annual day allowances, paid status, and attachment rules.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
        >
          + Add Leave Type
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search leave types by name or description..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm dark:divide-white/[0.08]">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#080F1F]/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Leave Type</th>
                <th className="px-5 py-3.5">Days / Year</th>
                <th className="px-5 py-3.5">Paid</th>
                <th className="px-5 py-3.5">Attachment</th>
                <th className="px-5 py-3.5">Status</th>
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
                    Loading leave types...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No leave types found. Click &quot;+ Add Leave Type&quot; to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                        {item.name}
                      </div>
                      {item.description && (
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {item.description}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {item.default_days_per_year}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                      {item.is_paid ? 'Paid' : 'Unpaid'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                      {item.requires_attachment ? 'Required' : 'Optional'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.is_active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-white/[0.08] dark:text-slate-300'
                        }`}
                      >
                        {item.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.06]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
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

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowModal(false)}
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {editing ? 'Edit Leave Type' : 'New Leave Type'}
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
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Leave Type'}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.name
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Name *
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
                      setFieldErrors((p) => ({ ...p, name: undefined }));
                    }
                  }}
                  placeholder="Annual Leave"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.defaultDays
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Default Days / Year
                  {fieldErrors.defaultDays && (
                    <span className="ml-1.5 font-normal">({fieldErrors.defaultDays})</span>
                  )}
                </label>
                <input
                  type="number"
                  min={0}
                  max={366}
                  step="0.5"
                  value={defaultDays}
                  onChange={(e) => {
                    setDefaultDays(e.target.value);
                    if (fieldErrors.defaultDays) {
                      setFieldErrors((p) => ({ ...p, defaultDays: undefined }));
                    }
                  }}
                  className={INPUT_CLASS}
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
                  placeholder="Optional details..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isPaid}
                    onChange={(e) => setIsPaid(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary"
                  />
                  Paid leave
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={requiresAttachment}
                    onChange={(e) => setRequiresAttachment(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary"
                  />
                  Requires attachment
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary"
                  />
                  Active
                </label>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

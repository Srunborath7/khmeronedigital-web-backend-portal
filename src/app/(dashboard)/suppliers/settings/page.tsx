'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  supplierTypeApi,
  type SupplierTypeResponse,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function SupplierSettingsPage() {
  const [supplierTypes, setSupplierTypes] = useState<SupplierTypeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingDesc, setEditingDesc] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadTypes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await supplierTypeApi.list({ limit: 200 });
      setSupplierTypes(res.data ?? []);
    } catch {
      setSupplierTypes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTypes();
  }, [loadTypes]);

  async function handleAdd() {
    const trimmed = newName.trim();
    if (trimmed.length < 2) {
      toast.error('Invalid name', 'Supplier type name must be at least 2 characters.');
      return;
    }
    setAdding(true);
    try {
      const res = await supplierTypeApi.create({
        name: trimmed,
        description: newDesc.trim() || null,
        is_active: true,
      });
      setSupplierTypes((prev) =>
        [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setNewName('');
      setNewDesc('');
      toast.success('Supplier type created', res.data.name);
    } catch (err) {
      toast.error(
        'Create failed',
        err instanceof ApiError ? err.message : 'Unable to create supplier type.',
      );
    } finally {
      setAdding(false);
    }
  }

  async function handleSaveEdit(item: SupplierTypeResponse) {
    const trimmed = editingName.trim();
    const nextDesc = editingDesc.trim() || null;
    if (trimmed.length < 2) {
      toast.error('Invalid name', 'Supplier type name must be at least 2 characters.');
      return;
    }
    if (trimmed === item.name && nextDesc === (item.description ?? null)) {
      setEditingId(null);
      return;
    }
    setBusyId(item.id);
    try {
      const res = await supplierTypeApi.update(item.id, {
        name: trimmed,
        description: nextDesc,
      });
      setSupplierTypes((prev) =>
        prev.map((t) => (t.id === item.id ? res.data : t)),
      );
      setEditingId(null);
      toast.success('Supplier type updated', res.data.name);
    } catch (err) {
      toast.error(
        'Update failed',
        err instanceof ApiError ? err.message : 'Unable to update supplier type.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleStatus(item: SupplierTypeResponse) {
    setBusyId(item.id);
    try {
      const res = await supplierTypeApi.update(item.id, {
        is_active: !item.is_active,
      });
      setSupplierTypes((prev) =>
        prev.map((t) => (t.id === item.id ? res.data : t)),
      );
      toast.success(
        res.data.is_active
          ? 'Supplier type activated'
          : 'Supplier type deactivated',
        res.data.name,
      );
    } catch (err) {
      toast.error(
        'Update failed',
        err instanceof ApiError ? err.message : 'Unable to update status.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: SupplierTypeResponse) {
    setBusyId(item.id);
    try {
      await supplierTypeApi.remove(item.id);
      setSupplierTypes((prev) => prev.filter((t) => t.id !== item.id));
      toast.success('Supplier type deleted', item.name);
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete supplier type.',
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="w-full space-y-5">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link
            href="/suppliers"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Suppliers
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            Settings
          </span>
        </div>

        <Link
          href="/suppliers/list"
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
        >
          View Suppliers
        </Link>
      </div>

      {/* Main Settings Surface (System Settings Style) */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Header with Icon */}
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20 dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
              <path d="M15 18H9" />
              <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
              <circle cx="17" cy="18" r="2" />
              <circle cx="7" cy="18" r="2" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              Supplier Settings
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Configure supplier classifications and vendor management defaults.
            </p>
          </div>
        </div>

        {/* Underlined Tabs */}
        <div className="mt-6 flex flex-wrap gap-1 border-b border-slate-200/80 dark:border-white/[0.08]">
          <button
            type="button"
            className="relative -mb-px inline-flex items-center gap-2 border-b-2 border-primary px-4 py-2.5 text-xs font-semibold text-primary transition dark:border-[#22D3EE] dark:text-[#22D3EE]"
          >
            <span>Supplier Types</span>
            <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
              {supplierTypes.length}
            </span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="mt-6 space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Supplier Types
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Manage supplier types inline (e.g. Manufacturer, Wholesaler, Distributor). Click a status pill to toggle active/inactive.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
                placeholder="New supplier type..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] sm:w-48 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
                placeholder="Description (optional)..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] sm:w-56 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
              />
              <button
                type="button"
                disabled={adding}
                onClick={handleAdd}
                className="h-9 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
              >
                {adding ? 'Adding...' : '+ Add'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-white/[0.08]">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-500 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="w-28 px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={5} className="px-4 py-3">
                      <div className="h-6 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-white/[0.06]" />
                    </td>
                  </tr>
                ))
              ) : supplierTypes.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No supplier types yet. Add one above.
                  </td>
                </tr>
              ) : (
                supplierTypes.map((item) => {
                  const isEditing = editingId === item.id;
                  const isBusy = busyId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className="group transition hover:bg-slate-50/60 dark:hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-2.5">
                        {isEditing ? (
                          <input
                            aria-label={`Rename ${item.name}`}
                            autoFocus
                            disabled={isBusy}
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveEdit(item);
                              } else if (e.key === 'Escape') {
                                setEditingId(null);
                              }
                            }}
                            className="h-8 w-52 rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] disabled:bg-slate-50 disabled:text-slate-500 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                          />
                        ) : (
                          <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                            {item.name}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">
                        {isEditing ? (
                          <input
                            aria-label={`Description for ${item.name}`}
                            disabled={isBusy}
                            value={editingDesc}
                            onChange={(e) => setEditingDesc(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveEdit(item);
                              } else if (e.key === 'Escape') {
                                setEditingId(null);
                              }
                            }}
                            placeholder="Optional description..."
                            className="h-8 w-full max-w-xs rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] disabled:bg-slate-50 disabled:text-slate-500 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                          />
                        ) : (
                          <span className="block max-w-xs truncate text-xs">
                            {item.description ?? '—'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleStatus(item)}
                          title="Click to change status"
                          className="cursor-pointer disabled:opacity-60"
                        >
                          {item.is_active ? (
                            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400">
                              <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                              Inactive
                            </span>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-slate-500 dark:text-slate-400">
                        {formatShortDate(item.created_at)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div
                          className={`flex items-center justify-end gap-1 transition-opacity ${
                            isEditing
                              ? 'opacity-100'
                              : 'opacity-0 focus-within:opacity-100 group-hover:opacity-100'
                          }`}
                        >
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                aria-label="Save"
                                disabled={isBusy}
                                onClick={() => handleSaveEdit(item)}
                                className="rounded p-1.5 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50 dark:hover:bg-emerald-500/10"
                              >
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="14"
                                  height="14"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <path d="M20 6 9 17l-5-5" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                aria-label="Cancel"
                                disabled={isBusy}
                                onClick={() => setEditingId(null)}
                                className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                              >
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="14"
                                  height="14"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <path d="M18 6 6 18" />
                                  <path d="m6 6 12 12" />
                                </svg>
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Rename ${item.name}`}
                              disabled={isBusy}
                              onClick={() => {
                                setEditingId(item.id);
                                setEditingName(item.name);
                                setEditingDesc(item.description ?? '');
                              }}
                              className="rounded p-1.5 text-slate-400 transition hover:bg-[#EAF5FE] hover:text-[#0D87FF] dark:hover:bg-[#22D3EE]/10 dark:hover:text-[#22D3EE]"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
                                <path d="m15 5 4 4" />
                              </svg>
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Delete ${item.name}`}
                            disabled={isBusy}
                            onClick={() => handleDelete(item)}
                            className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M10 11v6" />
                              <path d="M14 11v6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                              <path d="M3 6h18" />
                              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
        </div>
      </div>
    </div>
  );
}

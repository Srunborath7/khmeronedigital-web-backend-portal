'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  productVariantApi,
  type ProductVariantResponse,
} from '@/services/inventory';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

export function parseAttributesInput(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    const val = trimmed.slice(colonIdx + 1).trim();
    if (key && val) {
      result[key] = val;
    }
  }
  return result;
}

export function formatAttributes(attrs: Record<string, string> | undefined): string {
  if (!attrs) return '';
  return Object.entries(attrs)
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');
}

interface ProductVariantsSectionProps {
  productId: string;
}

export function ProductVariantsSection({
  productId,
}: ProductVariantsSectionProps) {
  const [variants, setVariants] = useState<ProductVariantResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [newAttrs, setNewAttrs] = useState('');
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingAttrs, setEditingAttrs] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadVariants = useCallback(async () => {
    setLoading(true);
    try {
      const res = await productVariantApi.list({
        product_id: productId,
        limit: 200,
      });
      setVariants(res.data ?? []);
    } catch {
      setVariants([]);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadVariants();
  }, [loadVariants]);

  async function handleAdd() {
    const trimmed = newName.trim();
    if (!trimmed) {
      toast.error('Invalid name', 'Variant name is required (e.g. Red / XL).');
      return;
    }
    setAdding(true);
    try {
      const res = await productVariantApi.create({
        product_id: productId,
        name: trimmed,
        attributes: parseAttributesInput(newAttrs),
        is_active: true,
      });
      setVariants((prev) =>
        [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setNewName('');
      setNewAttrs('');
      toast.success('Variant added', res.data.name);
    } catch (err) {
      toast.error(
        'Create failed',
        err instanceof ApiError ? err.message : 'Unable to create variant.',
      );
    } finally {
      setAdding(false);
    }
  }

  async function handleSaveEdit(variant: ProductVariantResponse) {
    const trimmed = editingName.trim();
    if (!trimmed) {
      toast.error('Invalid name', 'Variant name is required.');
      return;
    }
    setBusyId(variant.id);
    try {
      const res = await productVariantApi.update(variant.id, {
        name: trimmed,
        attributes: parseAttributesInput(editingAttrs),
      });
      setVariants((prev) =>
        prev.map((v) => (v.id === variant.id ? res.data : v)),
      );
      setEditingId(null);
      toast.success('Variant updated', res.data.name);
    } catch (err) {
      toast.error(
        'Update failed',
        err instanceof ApiError ? err.message : 'Unable to update variant.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleStatus(variant: ProductVariantResponse) {
    setBusyId(variant.id);
    try {
      const res = await productVariantApi.update(variant.id, {
        is_active: !variant.is_active,
      });
      setVariants((prev) =>
        prev.map((v) => (v.id === variant.id ? res.data : v)),
      );
      toast.success(
        res.data.is_active ? 'Variant activated' : 'Variant deactivated',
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

  async function handleDelete(variant: ProductVariantResponse) {
    setBusyId(variant.id);
    try {
      await productVariantApi.remove(variant.id);
      setVariants((prev) => prev.filter((v) => v.id !== variant.id));
      toast.success('Variant deleted', variant.name);
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete variant.',
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Product Variants ({variants.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Manage options like size or color. Format attributes as{' '}
            <span className="font-mono">color: Red, size: XL</span>.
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
            placeholder="Variant name (e.g. Red / XL)..."
            className="h-9 w-48 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />
          <input
            type="text"
            value={newAttrs}
            onChange={(e) => setNewAttrs(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="color: Red, size: XL"
            className="h-9 w-52 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />
          <button
            type="button"
            disabled={adding}
            onClick={handleAdd}
            className="h-9 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
          >
            {adding ? 'Adding...' : '+ Add Variant'}
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/[0.08]">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-500 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Variant Name</th>
              <th className="px-4 py-3 font-medium">Attributes</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="w-28 px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={4} className="px-4 py-3">
                    <div className="h-6 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-white/[0.06]" />
                  </td>
                </tr>
              ))
            ) : variants.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  No variants yet. Add one above.
                </td>
              </tr>
            ) : (
              variants.map((variant) => {
                const isEditing = editingId === variant.id;
                const isBusy = busyId === variant.id;
                const attrEntries = Object.entries(variant.attributes ?? {});
                return (
                  <tr
                    key={variant.id}
                    className="group transition hover:bg-slate-50/60 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-2.5">
                      {isEditing ? (
                        <input
                          aria-label={`Rename ${variant.name}`}
                          autoFocus
                          disabled={isBusy}
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveEdit(variant);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          className="h-8 w-52 rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] disabled:bg-slate-50 disabled:text-slate-500 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                        />
                      ) : (
                        <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                          {variant.name}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {isEditing ? (
                        <input
                          aria-label={`Attributes for ${variant.name}`}
                          disabled={isBusy}
                          value={editingAttrs}
                          onChange={(e) => setEditingAttrs(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveEdit(variant);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          placeholder="color: Red, size: XL"
                          className="h-8 w-full max-w-xs rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] disabled:bg-slate-50 disabled:text-slate-500 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                        />
                      ) : attrEntries.length === 0 ? (
                        <span className="text-xs text-slate-400">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {attrEntries.map(([k, v]) => (
                            <span
                              key={k}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-white/[0.06] dark:text-slate-300"
                            >
                              <span className="text-slate-400">{k}:</span>
                              <span>{v}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(variant)}
                        title="Click to change status"
                        className="cursor-pointer disabled:opacity-60"
                      >
                        {variant.is_active ? (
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
                              onClick={() => handleSaveEdit(variant)}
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
                            aria-label={`Edit ${variant.name}`}
                            disabled={isBusy}
                            onClick={() => {
                              setEditingId(variant.id);
                              setEditingName(variant.name);
                              setEditingAttrs(formatAttributes(variant.attributes));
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
                          aria-label={`Delete ${variant.name}`}
                          disabled={isBusy}
                          onClick={() => handleDelete(variant)}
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
  );
}

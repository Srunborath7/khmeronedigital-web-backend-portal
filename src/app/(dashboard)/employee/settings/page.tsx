'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  employeeTypeApi,
  resignStatusApi,
  resignTypeApi,
  type EmployeeTypeResponse,
  type ResignStatusResponse,
  type ResignTypeResponse,
} from '@/services/employee';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

type SettingTab = 'employee_types' | 'resign_types' | 'resign_statuses';

const COLOR_OPTIONS = [
  { value: '', label: 'Default' },
  { value: 'amber', label: 'Amber' },
  { value: 'emerald', label: 'Emerald' },
  { value: 'rose', label: 'Rose' },
  { value: 'sky', label: 'Sky' },
  { value: 'slate', label: 'Slate' },
];

const COLOR_BADGE_MAP: Record<string, string> = {
  amber:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  emerald:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  rose: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
  sky: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  slate:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-300',
};

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

interface CatalogRow {
  id: string;
  name: string;
  description: string | null;
  color?: string | null;
  is_default?: boolean;
  is_active: boolean;
  created_at: string;
}

interface InlineSettingTableProps {
  title: string;
  subtitle: string;
  singularLabel: string;
  namePlaceholder: string;
  emptyText: string;
  loading: boolean;
  items: CatalogRow[];
  showColorAndDefault?: boolean;
  onCreate: (payload: {
    name: string;
    description: string | null;
    color?: string | null;
    is_default?: boolean;
  }) => Promise<void>;
  onUpdate: (
    item: CatalogRow,
    payload: {
      name: string;
      description: string | null;
      color?: string | null;
      is_default?: boolean;
    },
  ) => Promise<void>;
  onToggleStatus: (item: CatalogRow) => Promise<void>;
  onDelete: (item: CatalogRow) => Promise<void>;
}

function InlineSettingTable({
  title,
  subtitle,
  singularLabel,
  namePlaceholder,
  emptyText,
  loading,
  items,
  showColorAndDefault = false,
  onCreate,
  onUpdate,
  onToggleStatus,
  onDelete,
}: InlineSettingTableProps) {
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newColor, setNewColor] = useState('');
  const [newIsDefault, setNewIsDefault] = useState(false);
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingDesc, setEditingDesc] = useState('');
  const [editingColor, setEditingColor] = useState('');
  const [editingIsDefault, setEditingIsDefault] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleAdd() {
    const trimmed = newName.trim();
    if (trimmed.length < 2) {
      toast.error(
        'Invalid name',
        `${singularLabel} name must be at least 2 characters.`,
      );
      return;
    }
    setAdding(true);
    try {
      await onCreate({
        name: trimmed,
        description: newDesc.trim() || null,
        ...(showColorAndDefault
          ? { color: newColor || null, is_default: newIsDefault }
          : {}),
      });
      setNewName('');
      setNewDesc('');
      setNewColor('');
      setNewIsDefault(false);
    } finally {
      setAdding(false);
    }
  }

  async function handleSaveEdit(item: CatalogRow) {
    const trimmed = editingName.trim();
    if (trimmed.length < 2) {
      toast.error(
        'Invalid name',
        `${singularLabel} name must be at least 2 characters.`,
      );
      return;
    }
    setBusyId(item.id);
    try {
      await onUpdate(item, {
        name: trimmed,
        description: editingDesc.trim() || null,
        ...(showColorAndDefault
          ? { color: editingColor || null, is_default: editingIsDefault }
          : {}),
      });
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggle(item: CatalogRow) {
    setBusyId(item.id);
    try {
      await onToggleStatus(item);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(item: CatalogRow) {
    setBusyId(item.id);
    try {
      await onDelete(item);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {subtitle}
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
            placeholder={namePlaceholder}
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] sm:w-44 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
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
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] sm:w-52 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          />
          {showColorAndDefault && (
            <>
              <select
                aria-label="Status badge color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-[#0D87FF] focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-slate-200"
              >
                {COLOR_OPTIONS.map((c) => (
                  <option key={c.value || 'default'} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={newIsDefault}
                  onChange={(e) => setNewIsDefault(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-primary"
                />
                <span>Default</span>
              </label>
            </>
          )}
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
              {showColorAndDefault && (
                <th className="px-4 py-3 font-medium">Badge / Default</th>
              )}
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Created</th>
              <th className="w-28 px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={showColorAndDefault ? 6 : 5} className="px-4 py-3">
                    <div className="h-6 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-white/[0.06]" />
                  </td>
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td
                  colSpan={showColorAndDefault ? 6 : 5}
                  className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              items.map((item) => {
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
                          className="h-8 w-44 rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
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
                          className="h-8 w-full max-w-xs rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-900 outline-none focus:border-[#0D87FF] focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                        />
                      ) : (
                        <span className="block max-w-xs truncate text-xs">
                          {item.description ?? '—'}
                        </span>
                      )}
                    </td>

                    {showColorAndDefault && (
                      <td className="px-4 py-2.5">
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Color for ${item.name}`}
                              value={editingColor}
                              onChange={(e) => setEditingColor(e.target.value)}
                              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200"
                            >
                              {COLOR_OPTIONS.map((c) => (
                                <option key={c.value || 'default'} value={c.value}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                            <label className="inline-flex items-center gap-1 text-xs">
                              <input
                                type="checkbox"
                                checked={editingIsDefault}
                                onChange={(e) =>
                                  setEditingIsDefault(e.target.checked)
                                }
                              />
                              <span>Default</span>
                            </label>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                COLOR_BADGE_MAP[item.color ?? ''] ??
                                COLOR_BADGE_MAP.slate
                              }`}
                            >
                              {item.color || 'default'}
                            </span>
                            {item.is_default && (
                              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                                Default
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    )}

                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggle(item)}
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
                              setEditingColor(item.color ?? '');
                              setEditingIsDefault(Boolean(item.is_default));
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
                          onClick={() => handleRemove(item)}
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

export default function EmployeeSettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingTab>('employee_types');
  const [loading, setLoading] = useState(true);

  const [employeeTypes, setEmployeeTypes] = useState<EmployeeTypeResponse[]>([]);
  const [resignTypes, setResignTypes] = useState<ResignTypeResponse[]>([]);
  const [resignStatuses, setResignStatuses] = useState<ResignStatusResponse[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, resignTypeRes, resignStatusRes] = await Promise.all([
        employeeTypeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        resignTypeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        resignStatusApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      ]);
      setEmployeeTypes(empRes.data ?? []);
      setResignTypes(resignTypeRes.data ?? []);
      setResignStatuses(resignStatusRes.data ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="w-full space-y-5">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link
            href="/employee"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Employees
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            Settings
          </span>
        </div>

        <Link
          href="/employee/list"
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
        >
          View Employees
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
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              Employee &amp; Resign Settings
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Manage employee classifications, resignation types, and resignation workflow statuses.
            </p>
          </div>
        </div>

        {/* Underlined Tabs */}
        <div className="mt-6 flex flex-wrap gap-1 border-b border-slate-200/80 dark:border-white/[0.08]">
          {[
            {
              id: 'employee_types' as const,
              label: 'Employee Types',
              count: employeeTypes.length,
            },
            {
              id: 'resign_types' as const,
              label: 'Resign Types',
              count: resignTypes.length,
            },
            {
              id: 'resign_statuses' as const,
              label: 'Resign Statuses',
              count: resignStatuses.length,
            },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative -mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                  isActive
                    ? 'border-primary text-primary dark:border-[#22D3EE] dark:text-[#22D3EE]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    isActive
                      ? 'bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                      : 'bg-slate-100 text-slate-500 dark:bg-white/[0.08] dark:text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="mt-6">
          {activeTab === 'employee_types' && (
            <InlineSettingTable
              title="Employee Types"
              subtitle="Configure employment classifications (e.g. Full-time, Part-time, Contractor, Intern)."
              singularLabel="Employee type"
              namePlaceholder="New employee type..."
              emptyText="No employee types yet. Add one above."
              loading={loading}
              items={employeeTypes}
              onCreate={async (payload) => {
                try {
                  const res = await employeeTypeApi.create({
                    ...payload,
                    is_active: true,
                  });
                  setEmployeeTypes((prev) =>
                    [...prev, res.data].sort((a, b) =>
                      a.name.localeCompare(b.name),
                    ),
                  );
                  toast.success('Employee type created', res.data.name);
                } catch (err) {
                  toast.error(
                    'Create failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to create employee type.',
                  );
                  throw err;
                }
              }}
              onUpdate={async (item, payload) => {
                try {
                  const res = await employeeTypeApi.update(item.id, payload);
                  setEmployeeTypes((prev) =>
                    prev.map((x) => (x.id === item.id ? res.data : x)),
                  );
                  toast.success('Employee type updated', res.data.name);
                } catch (err) {
                  toast.error(
                    'Update failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to update employee type.',
                  );
                  throw err;
                }
              }}
              onToggleStatus={async (item) => {
                try {
                  const res = await employeeTypeApi.update(item.id, {
                    is_active: !item.is_active,
                  });
                  setEmployeeTypes((prev) =>
                    prev.map((x) => (x.id === item.id ? res.data : x)),
                  );
                  toast.success(
                    res.data.is_active
                      ? 'Employee type activated'
                      : 'Employee type deactivated',
                    res.data.name,
                  );
                } catch (err) {
                  toast.error(
                    'Update failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to update status.',
                  );
                }
              }}
              onDelete={async (item) => {
                try {
                  await employeeTypeApi.remove(item.id);
                  setEmployeeTypes((prev) =>
                    prev.filter((x) => x.id !== item.id),
                  );
                  toast.success('Employee type deleted', item.name);
                } catch (err) {
                  toast.error(
                    'Delete failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to delete employee type.',
                  );
                }
              }}
            />
          )}

          {activeTab === 'resign_types' && (
            <InlineSettingTable
              title="Resign Types"
              subtitle="Configure separation types (e.g. Voluntary, Involuntary, Retirement, Contract End)."
              singularLabel="Resign type"
              namePlaceholder="New resign type..."
              emptyText="No resign types yet. Add one above."
              loading={loading}
              items={resignTypes}
              onCreate={async (payload) => {
                try {
                  const res = await resignTypeApi.create({
                    ...payload,
                    is_active: true,
                  });
                  setResignTypes((prev) =>
                    [...prev, res.data].sort((a, b) =>
                      a.name.localeCompare(b.name),
                    ),
                  );
                  toast.success('Resign type created', res.data.name);
                } catch (err) {
                  toast.error(
                    'Create failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to create resign type.',
                  );
                  throw err;
                }
              }}
              onUpdate={async (item, payload) => {
                try {
                  const res = await resignTypeApi.update(item.id, payload);
                  setResignTypes((prev) =>
                    prev.map((x) => (x.id === item.id ? res.data : x)),
                  );
                  toast.success('Resign type updated', res.data.name);
                } catch (err) {
                  toast.error(
                    'Update failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to update resign type.',
                  );
                  throw err;
                }
              }}
              onToggleStatus={async (item) => {
                try {
                  const res = await resignTypeApi.update(item.id, {
                    is_active: !item.is_active,
                  });
                  setResignTypes((prev) =>
                    prev.map((x) => (x.id === item.id ? res.data : x)),
                  );
                  toast.success(
                    res.data.is_active
                      ? 'Resign type activated'
                      : 'Resign type deactivated',
                    res.data.name,
                  );
                } catch (err) {
                  toast.error(
                    'Update failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to update status.',
                  );
                }
              }}
              onDelete={async (item) => {
                try {
                  await resignTypeApi.remove(item.id);
                  setResignTypes((prev) =>
                    prev.filter((x) => x.id !== item.id),
                  );
                  toast.success('Resign type deleted', item.name);
                } catch (err) {
                  toast.error(
                    'Delete failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to delete resign type.',
                  );
                }
              }}
            />
          )}

          {activeTab === 'resign_statuses' && (
            <InlineSettingTable
              title="Resign Statuses"
              subtitle="Configure resignation workflow statuses (e.g. Pending, Approved, Rejected, Withdrawn)."
              singularLabel="Resign status"
              namePlaceholder="New resign status..."
              emptyText="No resign statuses yet. Add one above."
              loading={loading}
              items={resignStatuses}
              showColorAndDefault
              onCreate={async (payload) => {
                try {
                  const res = await resignStatusApi.create({
                    ...payload,
                    is_active: true,
                  });
                  setResignStatuses((prev) =>
                    [...prev, res.data].sort((a, b) =>
                      a.name.localeCompare(b.name),
                    ),
                  );
                  toast.success('Resign status created', res.data.name);
                } catch (err) {
                  toast.error(
                    'Create failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to create resign status.',
                  );
                  throw err;
                }
              }}
              onUpdate={async (item, payload) => {
                try {
                  const res = await resignStatusApi.update(item.id, payload);
                  setResignStatuses((prev) =>
                    prev.map((x) => (x.id === item.id ? res.data : x)),
                  );
                  toast.success('Resign status updated', res.data.name);
                } catch (err) {
                  toast.error(
                    'Update failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to update resign status.',
                  );
                  throw err;
                }
              }}
              onToggleStatus={async (item) => {
                try {
                  const res = await resignStatusApi.update(item.id, {
                    is_active: !item.is_active,
                  });
                  setResignStatuses((prev) =>
                    prev.map((x) => (x.id === item.id ? res.data : x)),
                  );
                  toast.success(
                    res.data.is_active
                      ? 'Resign status activated'
                      : 'Resign status deactivated',
                    res.data.name,
                  );
                } catch (err) {
                  toast.error(
                    'Update failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to update status.',
                  );
                }
              }}
              onDelete={async (item) => {
                try {
                  await resignStatusApi.remove(item.id);
                  setResignStatuses((prev) =>
                    prev.filter((x) => x.id !== item.id),
                  );
                  toast.success('Resign status deleted', item.name);
                } catch (err) {
                  toast.error(
                    'Delete failed',
                    err instanceof ApiError
                      ? err.message
                      : 'Unable to delete resign status.',
                  );
                }
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

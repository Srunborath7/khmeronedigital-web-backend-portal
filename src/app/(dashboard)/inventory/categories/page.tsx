'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  DataTable,
  TableActionsMenu,
  reorderList,
  type DataTableColumn,
  type TableActionItem,
} from '@/components/ui/DataTable';
import { Select } from '@/components/ui/Select';
import {
  categoryApi,
  type CategoryCreateRequest,
  type CategoryResponse,
} from '@/services/inventory';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

export default function InventoryCategoriesPage() {
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CategoryResponse | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [nameError, setNameError] = useState<string | undefined>(undefined);

  const fetchData = useCallback(async () => {
    const res = await categoryApi.list({
      limit: 200,
      is_active:
        statusFilter === 'all' ? undefined : statusFilter === 'active',
    });
    return res.data ?? [];
  }, [statusFilter]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const data = await fetchData();
      setCategories(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load categories.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  useEffect(() => {
    let active = true;
    fetchData()
      .then((data) => {
        if (!active) return;
        setCategories(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load categories.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q)
    );
  }, [categories, search]);

  const stats = useMemo(() => {
    const active = categories.filter((c) => c.is_active).length;
    return {
      total: categories.length,
      active,
      inactive: categories.length - active,
    };
  }, [categories]);

  function openCreate() {
    setEditing(null);
    setName('');
    setDescription('');
    setIsActive(true);
    setNameError(undefined);
    setShowForm(true);
  }

  function openEdit(cat: CategoryResponse) {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description ?? '');
    setIsActive(cat.is_active);
    setNameError(undefined);
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setNameError('Minimum 2 characters');
      return;
    }

    setSaving(true);
    const payload: CategoryCreateRequest = {
      name: name.trim(),
      description: description.trim() || null,
      is_active: isActive,
    };

    try {
      if (editing) {
        await categoryApi.update(editing.id, payload);
        toast.success('Category updated', payload.name);
      } else {
        await categoryApi.create(payload);
        toast.success('Category created', payload.name);
      }
      setShowForm(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save category.'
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
        selectedIds.map((id) => categoryApi.remove(id))
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(
          'Categories deleted',
          `${succeeded} categor${succeeded > 1 ? 'ies' : 'y'} deleted.`
        );
      }
      if (failed > 0) {
        toast.error(
          'Some deletes failed',
          `${failed} categor${failed > 1 ? 'ies' : 'y'} could not be deleted.`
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
              const target = categories.find((c) => c.id === selectedIds[0]);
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

  const columns: DataTableColumn<CategoryResponse>[] = [
    {
      key: 'name',
      header: 'Category Name',
      render: (c) => (
        <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
          {c.name}
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (c) => (
        <div className="max-w-md truncate">{c.description ?? '—'}</div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            c.is_active
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
          }`}
        >
          {c.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Categories
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Organize products into categories for catalog filtering and reporting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <TableActionsMenu
            selectedCount={selectedIds.length}
            actions={tableActions}
            onClear={() => setSelectedIds([])}
            disabled={acting}
          />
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
            + Add Category
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Categories
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.active}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Inactive
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-500 dark:text-slate-400">
            {stats.inactive}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by category name or description..."
          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />
        <div className="w-40">
          <Select
            ariaLabel="Filter by status"
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as 'all' | 'active' | 'inactive')}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>
      </div>

      {/* Table */}
      <DataTable
        rows={filteredCategories}
        columns={columns}
        loading={loading}
        loadingText="Loading categories..."
        emptyText='No categories found. Click "+ Add Category" to create one.'
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        onRowClick={openEdit}
        onReorder={(fromId, toId) =>
          setCategories((prev) => reorderList(prev, fromId, toId))
        }
      />

      {/* Create / Edit Category Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowForm(false)}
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
                  {editing ? 'Edit Category' : 'Add Category'}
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
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    nameError
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Category Name *
                  {nameError && <span className="ml-1.5 font-normal">({nameError})</span>}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError(undefined);
                  }}
                  placeholder="e.g. Electronics"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional description..."
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Active category
                </label>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

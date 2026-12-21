'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  DataTable,
  TableActionsMenu,
  reorderList,
  type DataTableColumn,
  type TableActionItem,
} from '@/components/ui/DataTable';
import { Select } from '@/components/ui/Select';
import {
  supplierApi,
  supplierTypeApi,
  type SupplierResponse,
  type SupplierTypeResponse,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

type SupplierTab = 'suppliers' | 'settings';

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function InventorySuppliersPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SupplierTab>('suppliers');

  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);
  const [supplierTypes, setSupplierTypes] = useState<SupplierTypeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Suppliers tab filters & selection
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  // Settings (Supplier Types) inline CRUD state
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeDesc, setNewTypeDesc] = useState('');
  const [addingType, setAddingType] = useState(false);
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [editingTypeName, setEditingTypeName] = useState('');
  const [editingTypeDesc, setEditingTypeDesc] = useState('');
  const [typeBusyId, setTypeBusyId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    const [supRes, typeRes] = await Promise.all([
      supplierApi.list({
        limit: 200,
        supplier_type_id: typeFilter === 'all' ? undefined : typeFilter,
        is_active: statusFilter === 'all' ? undefined : statusFilter === 'active',
      }),
      supplierTypeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);
    return {
      suppliers: supRes.data ?? [],
      supplierTypes: typeRes.data ?? [],
    };
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchData()
      .then((res) => {
        if (!active) return;
        setSuppliers(res.suppliers);
        setSupplierTypes(res.supplierTypes);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load suppliers.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchData();
      setSuppliers(res.suppliers);
      setSupplierTypes(res.supplierTypes);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load suppliers.',
      );
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.code ?? '').toLowerCase().includes(q) ||
        (s.contact_name ?? '').toLowerCase().includes(q) ||
        (s.phone ?? '').toLowerCase().includes(q) ||
        (s.email ?? '').toLowerCase().includes(q) ||
        (s.supplier_type?.name ?? '').toLowerCase().includes(q),
    );
  }, [suppliers, search]);

  const stats = useMemo(() => {
    const total = suppliers.length;
    const active = suppliers.filter((s) => s.is_active).length;
    return { total, active, inactive: total - active };
  }, [suppliers]);

  async function handleBulkStatus(nextActive: boolean) {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      const updated = await Promise.all(
        selectedIds.map((id) =>
          supplierApi.update(id, { is_active: nextActive }).then((r) => r.data),
        ),
      );
      const map = new Map(updated.map((s) => [s.id, s]));
      setSuppliers((prev) => prev.map((s) => map.get(s.id) ?? s));
      toast.success(
        nextActive ? 'Suppliers activated' : 'Suppliers deactivated',
        `${selectedIds.length} supplier(s) updated.`,
      );
      setSelectedIds([]);
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to update suppliers.',
      );
    } finally {
      setActing(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      await Promise.all(selectedIds.map((id) => supplierApi.remove(id)));
      const idSet = new Set(selectedIds);
      setSuppliers((prev) => prev.filter((s) => !idSet.has(s.id)));
      toast.success('Suppliers deleted', `${selectedIds.length} supplier(s) removed.`);
      setSelectedIds([]);
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete suppliers.',
      );
    } finally {
      setActing(false);
    }
  }

  // Supplier Type inline handlers
  async function handleAddType() {
    const trimmed = newTypeName.trim();
    if (trimmed.length < 2) {
      toast.error('Invalid name', 'Supplier type name must be at least 2 characters.');
      return;
    }
    setAddingType(true);
    try {
      const res = await supplierTypeApi.create({
        name: trimmed,
        description: newTypeDesc.trim() || null,
        is_active: true,
      });
      setSupplierTypes((prev) =>
        [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setNewTypeName('');
      setNewTypeDesc('');
      toast.success('Supplier type created', res.data.name);
    } catch (err) {
      toast.error(
        'Create failed',
        err instanceof ApiError ? err.message : 'Unable to create supplier type.',
      );
    } finally {
      setAddingType(false);
    }
  }

  async function handleSaveTypeEdit(item: SupplierTypeResponse) {
    const trimmed = editingTypeName.trim();
    const nextDesc = editingTypeDesc.trim() || null;
    if (trimmed.length < 2) {
      toast.error('Invalid name', 'Supplier type name must be at least 2 characters.');
      return;
    }
    if (trimmed === item.name && nextDesc === (item.description ?? null)) {
      setEditingTypeId(null);
      return;
    }
    setTypeBusyId(item.id);
    try {
      const res = await supplierTypeApi.update(item.id, {
        name: trimmed,
        description: nextDesc,
      });
      setSupplierTypes((prev) =>
        prev.map((t) => (t.id === item.id ? res.data : t)),
      );
      setEditingTypeId(null);
      toast.success('Supplier type updated', res.data.name);
    } catch (err) {
      toast.error(
        'Update failed',
        err instanceof ApiError ? err.message : 'Unable to update supplier type.',
      );
    } finally {
      setTypeBusyId(null);
    }
  }

  async function handleToggleTypeStatus(item: SupplierTypeResponse) {
    setTypeBusyId(item.id);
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
      setTypeBusyId(null);
    }
  }

  async function handleDeleteType(item: SupplierTypeResponse) {
    setTypeBusyId(item.id);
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
      setTypeBusyId(null);
    }
  }

  const selectedSingle = useMemo(
    () =>
      selectedIds.length === 1
        ? suppliers.find((s) => s.id === selectedIds[0]) ?? null
        : null,
    [selectedIds, suppliers],
  );

  const tableActions: TableActionItem[] = [
    ...(selectedSingle
      ? [
          {
            label: 'Edit',
            onClick: () => router.push(`/suppliers/${selectedSingle.id}`),
          },
        ]
      : []),
    {
      label: 'Activate',
      onClick: () => handleBulkStatus(true),
    },
    {
      label: 'Deactivate',
      onClick: () => handleBulkStatus(false),
    },
    {
      label: 'Delete',
      destructive: true,
      onClick: handleBulkDelete,
    },
  ];

  const columns: DataTableColumn<SupplierResponse>[] = [
    {
      key: 'supplier',
      header: 'Supplier',
      render: (s) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
            {s.name}
          </div>
          {s.code && (
            <div className="mt-0.5 font-mono text-[11px] text-slate-400">
              {s.code}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (s) =>
        s.supplier_type ? (
          <span className="inline-flex rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary dark:border-[#22D3EE]/30 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
            {s.supplier_type.name}
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'contact',
      header: 'Contact',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (s) => (
        <div>
          <div>{s.contact_name ?? '—'}</div>
          {(s.phone || s.email) && (
            <div className="text-[11px] text-slate-400">
              {[s.phone, s.email].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'tax_id',
      header: 'Tax ID',
      className: 'text-xs font-mono text-slate-500 dark:text-slate-400',
      render: (s) => s.tax_id ?? '—',
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            s.is_active
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
          }`}
        >
          {s.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Tabs */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              Suppliers
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Manage vendors, supplier contacts, and supplier type settings.
            </p>
          </div>

          {activeTab === 'suppliers' && (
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
              <Link
                href="/suppliers/new"
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
              >
                + Add Supplier
              </Link>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-1 border-b border-slate-200/80 dark:border-white/[0.08]">
          {[
            { id: 'suppliers' as const, label: 'Suppliers', count: suppliers.length },
            {
              id: 'settings' as const,
              label: 'Settings (Supplier Types)',
              count: supplierTypes.length,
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
                      : 'bg-slate-100 text-slate-500 dark:bg-white/[0.06] dark:text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {activeTab === 'suppliers' ? (
        <>
          {/* Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Suppliers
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
              placeholder="Search by name, code, contact, phone, or email..."
              className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
            />
            <div className="w-48">
              <Select
                ariaLabel="Filter by supplier type"
                value={typeFilter}
                onChange={setTypeFilter}
                options={[
                  { value: 'all', label: 'All supplier types' },
                  ...supplierTypes.map((t) => ({ value: t.id, label: t.name })),
                ]}
              />
            </div>
            <div className="w-36">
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
            rows={filteredSuppliers}
            columns={columns}
            loading={loading}
            loadingText="Loading suppliers..."
            emptyText="No suppliers found. Click + Add Supplier to create one."
            selectedIds={selectedIds}
            onSelectedIdsChange={setSelectedIds}
            onRowClick={(s) => router.push(`/suppliers/${s.id}`)}
            onReorder={(fromId, toId) =>
              setSuppliers((prev) => reorderList(prev, fromId, toId))
            }
          />
        </>
      ) : (
        /* Settings Tab: Supplier Types Inline CRUD */
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage supplier types inline (e.g. Manufacturer, Wholesaler, Distributor). Click a status pill to toggle active/inactive.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddType();
                  }
                }}
                placeholder="New supplier type..."
                className="h-9 w-48 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
              />
              <input
                type="text"
                value={newTypeDesc}
                onChange={(e) => setNewTypeDesc(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddType();
                  }
                }}
                placeholder="Description (optional)..."
                className="h-9 w-56 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D87FF] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0D87FF] dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
              />
              <button
                type="button"
                disabled={addingType}
                onClick={handleAddType}
                className="h-9 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
              >
                {addingType ? 'Adding...' : '+ Add'}
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/[0.08]">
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
                {supplierTypes.length === 0 ? (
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
                    const isEditing = editingTypeId === item.id;
                    const isBusy = typeBusyId === item.id;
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
                              value={editingTypeName}
                              onChange={(e) => setEditingTypeName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveTypeEdit(item);
                                } else if (e.key === 'Escape') {
                                  setEditingTypeId(null);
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
                              value={editingTypeDesc}
                              onChange={(e) => setEditingTypeDesc(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveTypeEdit(item);
                                } else if (e.key === 'Escape') {
                                  setEditingTypeId(null);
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
                            onClick={() => handleToggleTypeStatus(item)}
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
                                  onClick={() => handleSaveTypeEdit(item)}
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
                                  onClick={() => setEditingTypeId(null)}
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
                                  setEditingTypeId(item.id);
                                  setEditingTypeName(item.name);
                                  setEditingTypeDesc(item.description ?? '');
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
                              onClick={() => handleDeleteType(item)}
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
      )}
    </div>
  );
}

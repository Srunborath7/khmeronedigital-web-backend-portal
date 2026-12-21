'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  DataTable,
  TableActionsMenu,
  reorderList,
  type DataTableColumn,
  type TableActionItem,
} from '@/components/ui/DataTable';
import { Select } from '@/components/ui/Select';
import { parseAttributesInput } from '@/components/inventory/ProductVariantsSection';
import {
  productApi,
  productVariantApi,
  type ProductResponse,
  type ProductVariantResponse,
} from '@/services/inventory';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

export default function InventoryVariantsPage() {
  const router = useRouter();
  const [variants, setVariants] = useState<ProductVariantResponse[]>([]);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  // Quick-add bar (no modal)
  const [showAdd, setShowAdd] = useState(false);
  const [addProductId, setAddProductId] = useState('');
  const [addName, setAddName] = useState('');
  const [addAttrs, setAddAttrs] = useState('');
  const [adding, setAdding] = useState(false);

  const fetchData = useCallback(async () => {
    const [varRes, prodRes] = await Promise.all([
      productVariantApi.list({
        limit: 200,
        product_id: productFilter === 'all' ? undefined : productFilter,
        is_active: statusFilter === 'all' ? undefined : statusFilter === 'active',
      }),
      productApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);
    return {
      variants: varRes.data ?? [],
      products: prodRes.data ?? [],
    };
  }, [productFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchData()
      .then((res) => {
        if (!active) return;
        setVariants(res.variants);
        setProducts(res.products);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load product variants.',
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
      setVariants(res.variants);
      setProducts(res.products);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load product variants.',
      );
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  const filteredVariants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return variants;
    return variants.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.product?.name ?? '').toLowerCase().includes(q) ||
        (v.product?.sku ?? '').toLowerCase().includes(q),
    );
  }, [variants, search]);

  const stats = useMemo(() => {
    const total = variants.length;
    const active = variants.filter((v) => v.is_active).length;
    return { total, active, inactive: total - active };
  }, [variants]);

  async function handleQuickAdd() {
    if (!addProductId) {
      toast.error('Product required', 'Please select a parent product.');
      return;
    }
    const trimmed = addName.trim();
    if (!trimmed) {
      toast.error('Name required', 'Please enter a variant name.');
      return;
    }
    setAdding(true);
    try {
      const res = await productVariantApi.create({
        product_id: addProductId,
        name: trimmed,
        attributes: parseAttributesInput(addAttrs),
        is_active: true,
      });
      setVariants((prev) => [res.data, ...prev]);
      setAddName('');
      setAddAttrs('');
      setShowAdd(false);
      toast.success('Variant created', res.data.name);
    } catch (err) {
      toast.error(
        'Create failed',
        err instanceof ApiError ? err.message : 'Unable to create variant.',
      );
    } finally {
      setAdding(false);
    }
  }

  async function handleBulkStatus(nextActive: boolean) {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      const updated = await Promise.all(
        selectedIds.map((id) =>
          productVariantApi
            .update(id, { is_active: nextActive })
            .then((r) => r.data),
        ),
      );
      const map = new Map(updated.map((v) => [v.id, v]));
      setVariants((prev) => prev.map((v) => map.get(v.id) ?? v));
      toast.success(
        nextActive ? 'Variants activated' : 'Variants deactivated',
        `${selectedIds.length} variant(s) updated.`,
      );
      setSelectedIds([]);
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to update variants.',
      );
    } finally {
      setActing(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      await Promise.all(selectedIds.map((id) => productVariantApi.remove(id)));
      const idSet = new Set(selectedIds);
      setVariants((prev) => prev.filter((v) => !idSet.has(v.id)));
      toast.success('Variants deleted', `${selectedIds.length} variant(s) removed.`);
      setSelectedIds([]);
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete variants.',
      );
    } finally {
      setActing(false);
    }
  }

  const selectedSingle = useMemo(
    () =>
      selectedIds.length === 1
        ? variants.find((v) => v.id === selectedIds[0]) ?? null
        : null,
    [selectedIds, variants],
  );

  const tableActions: TableActionItem[] = [
    ...(selectedSingle
      ? [
          {
            label: 'Open Product',
            onClick: () =>
              router.push(`/inventory/products/${selectedSingle.product_id}`),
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

  const columns: DataTableColumn<ProductVariantResponse>[] = [
    {
      key: 'name',
      header: 'Variant',
      render: (v) => (
        <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
          {v.name}
        </span>
      ),
    },
    {
      key: 'product',
      header: 'Product',
      render: (v) =>
        v.product ? (
          <div>
            <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
              {v.product.name}
            </div>
            <div className="font-mono text-[11px] text-slate-400">
              {v.product.sku}
            </div>
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'attributes',
      header: 'Attributes',
      render: (v) => {
        const entries = Object.entries(v.attributes ?? {});
        if (entries.length === 0) {
          return <span className="text-xs text-slate-400">—</span>;
        }
        return (
          <div className="flex flex-wrap gap-1.5">
            {entries.map(([k, val]) => (
              <span
                key={k}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-white/[0.06] dark:text-slate-300"
              >
                <span className="text-slate-400">{k}:</span>
                <span>{val}</span>
              </span>
            ))}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (v) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            v.is_active
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
          }`}
        >
          {v.is_active ? 'Active' : 'Inactive'}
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
            Product Variants
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Browse all product variants across your catalog or click a row to edit inside its parent product.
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
            onClick={() => setShowAdd((prev) => !prev)}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            {showAdd ? 'Close' : '+ Add Variant'}
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="rounded-2xl border border-primary/30 bg-white p-4 shadow-xs dark:border-[#22D3EE]/30 dark:bg-[#111C35]">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-60">
              <Select
                ariaLabel="Parent Product"
                value={addProductId}
                onChange={setAddProductId}
                options={[
                  { value: '', label: 'Select parent product...' },
                  ...products.map((p) => ({
                    value: p.id,
                    label: `${p.name} (${p.sku})`,
                  })),
                ]}
              />
            </div>
            <input
              type="text"
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              placeholder="Variant name (e.g. Red / XL)..."
              className="h-10 min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
            />
            <input
              type="text"
              value={addAttrs}
              onChange={(e) => setAddAttrs(e.target.value)}
              placeholder="color: Red, size: XL"
              className="h-10 min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
            />
            <button
              type="button"
              disabled={adding}
              onClick={handleQuickAdd}
              className="h-10 rounded-xl bg-primary px-4 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
            >
              {adding ? 'Adding...' : 'Save Variant'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Variants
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
          placeholder="Search by variant name, product, or SKU..."
          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />
        <div className="w-56">
          <Select
            ariaLabel="Filter by product"
            value={productFilter}
            onChange={setProductFilter}
            options={[
              { value: 'all', label: 'All products' },
              ...products.map((p) => ({ value: p.id, label: p.name })),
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
        rows={filteredVariants}
        columns={columns}
        loading={loading}
        loadingText="Loading product variants..."
        emptyText="No product variants found. Click + Add Variant to create one."
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        onRowClick={(v) => router.push(`/inventory/products/${v.product_id}`)}
        onReorder={(fromId, toId) =>
          setVariants((prev) => reorderList(prev, fromId, toId))
        }
      />
    </div>
  );
}

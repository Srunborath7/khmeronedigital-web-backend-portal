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
  categoryApi,
  productApi,
  type CategoryResponse,
  type ProductResponse,
  type ProductType,
} from '@/services/inventory';
import { branchApi, type BranchResponse } from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const PRODUCT_TYPE_OPTIONS: { value: ProductType; label: string }[] = [
  { value: 'storable', label: 'Storable' },
  { value: 'consumable', label: 'Consumable' },
  { value: 'service', label: 'Service' },
];

const TYPE_BADGE: Record<ProductType, string> = {
  storable:
    'bg-primary/10 text-primary border border-primary/20 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE] dark:border-[#22D3EE]/30',
  consumable:
    'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  service:
    'bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
};

function formatMoney(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '$0.00';
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function InventoryProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ProductType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  const fetchData = useCallback(async () => {
    const [prodRes, catRes, branchRes] = await Promise.all([
      productApi.list({
        limit: 200,
        product_type: typeFilter === 'all' ? undefined : typeFilter,
        category_id: categoryFilter === 'all' ? undefined : categoryFilter,
        is_active: statusFilter === 'all' ? undefined : statusFilter === 'active',
      }),
      categoryApi.list({ limit: 200, is_active: true }).catch(() => ({ data: [] })),
      branchApi.list({ limit: 100, is_active: true }).catch(() => ({ data: [] })),
    ]);
    return {
      products: prodRes.data ?? [],
      categories: catRes.data ?? [],
      branches: branchRes.data ?? [],
    };
  }, [typeFilter, categoryFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchData()
      .then((res) => {
        if (!active) return;
        setProducts(res.products);
        setCategories(res.categories);
        setBranches(res.branches);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load products.');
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
      setProducts(res.products);
      setCategories(res.categories);
      setBranches(res.branches);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  const branchMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches],
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode ?? '').toLowerCase().includes(q) ||
        (p.category?.name ?? '').toLowerCase().includes(q),
    );
  }, [products, search]);

  const stats = useMemo(() => {
    const total = products.length;
    const active = products.filter((p) => p.is_active).length;
    const storable = products.filter((p) => p.product_type === 'storable').length;
    const other = total - storable;
    return { total, active, storable, other };
  }, [products]);

  async function handleBulkStatus(nextActive: boolean) {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      const updated = await Promise.all(
        selectedIds.map((id) =>
          productApi.update(id, { is_active: nextActive }).then((r) => r.data),
        ),
      );
      const map = new Map(updated.map((p) => [p.id, p]));
      setProducts((prev) => prev.map((p) => map.get(p.id) ?? p));
      toast.success(
        nextActive ? 'Products activated' : 'Products deactivated',
        `${selectedIds.length} product(s) updated.`,
      );
      setSelectedIds([]);
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to update products.',
      );
    } finally {
      setActing(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      await Promise.all(selectedIds.map((id) => productApi.remove(id)));
      const idSet = new Set(selectedIds);
      setProducts((prev) => prev.filter((p) => !idSet.has(p.id)));
      toast.success('Products deleted', `${selectedIds.length} product(s) removed.`);
      setSelectedIds([]);
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete products.',
      );
    } finally {
      setActing(false);
    }
  }

  const selectedSingle = useMemo(
    () =>
      selectedIds.length === 1
        ? products.find((p) => p.id === selectedIds[0]) ?? null
        : null,
    [selectedIds, products],
  );

  const tableActions: TableActionItem[] = [
    ...(selectedSingle
      ? [
          {
            label: 'Edit',
            onClick: () => router.push(`/inventory/products/${selectedSingle.id}`),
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

  const columns: DataTableColumn<ProductResponse>[] = [
    {
      key: 'product',
      header: 'Product',
      render: (p) => (
        <div className="flex items-center gap-3">
          {p.image_url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={p.image_url}
              alt={p.name}
              className="h-9 w-9 shrink-0 rounded-lg border border-slate-200/80 object-cover dark:border-white/10"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-100 text-xs font-semibold text-slate-400 dark:border-white/10 dark:bg-white/[0.04]">
              {p.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
              {p.name}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span className="font-mono">{p.sku}</span>
              {p.barcode && <span>· {p.barcode}</span>}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (p) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
            TYPE_BADGE[p.product_type] ?? TYPE_BADGE.storable
          }`}
        >
          {p.product_type}
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (p) => p.category?.name ?? '—',
    },
    {
      key: 'unit',
      header: 'Unit',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (p) => (p.unit ? `${p.unit.name} (${p.unit.symbol})` : '—'),
    },
    {
      key: 'branch',
      header: 'Branch',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (p) =>
        p.branch_id
          ? branchMap.get(p.branch_id)?.name ?? p.branch_id.slice(0, 8)
          : '—',
    },
    {
      key: 'pricing',
      header: 'Cost / Sale',
      className: 'text-xs tabular-nums',
      render: (p) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
            {formatMoney(p.sale_price)}
          </div>
          <div className="text-[11px] text-slate-400">
            Cost: {formatMoney(p.cost_price)}
          </div>
        </div>
      ),
    },
    {
      key: 'tracking',
      header: 'Tracking',
      render: (p) => {
        const tags = [
          p.track_batch && 'Batch',
          p.track_expiry && 'Expiry',
          p.track_serial && 'Serial',
        ].filter(Boolean) as string[];
        if (tags.length === 0) {
          return <span className="text-xs text-slate-400">—</span>;
        }
        return (
          <div className="flex flex-wrap gap-1">
            {tags.map((t) => (
              <span
                key={t}
                className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-white/[0.06] dark:text-slate-300"
              >
                {t}
              </span>
            ))}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            p.is_active
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
          }`}
        >
          {p.is_active ? 'Active' : 'Inactive'}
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
            Products
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Manage product catalog, SKUs, barcodes, pricing, and batch/serial tracking.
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
          <Link
            href="/inventory/products/new"
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Product
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Products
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
            Storable
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary dark:text-[#22D3EE]">
            {stats.storable}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Consumable / Service
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
            {stats.other}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, SKU, barcode, or category..."
          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />
        <div className="w-40">
          <Select
            ariaLabel="Filter by product type"
            value={typeFilter}
            onChange={(val) => setTypeFilter(val as 'all' | ProductType)}
            options={[
              { value: 'all', label: 'All types' },
              ...PRODUCT_TYPE_OPTIONS,
            ]}
          />
        </div>
        <div className="w-44">
          <Select
            ariaLabel="Filter by category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: 'all', label: 'All categories' },
              ...categories.map((c) => ({ value: c.id, label: c.name })),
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
        rows={filteredProducts}
        columns={columns}
        loading={loading}
        loadingText="Loading products..."
        emptyText="No products found. Click + Add Product to create one."
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        onRowClick={(p) => router.push(`/inventory/products/${p.id}`)}
        onReorder={(fromId, toId) =>
          setProducts((prev) => reorderList(prev, fromId, toId))
        }
      />
    </div>
  );
}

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
  productApi,
  stockApi,
  type ProductResponse,
  type StockResponse,
} from '@/services/inventory';
import {
  branchApi,
  warehouseApi,
  type BranchResponse,
  type WarehouseResponse,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

function formatQty(val: string | number | null | undefined): string {
  const num = Number(val ?? 0);
  if (Number.isNaN(num)) return '0';
  return num.toLocaleString('en-US', { maximumFractionDigits: 3 });
}

export default function InventoryStocksPage() {
  const router = useRouter();
  const [stocks, setStocks] = useState<StockResponse[]>([]);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseResponse[]>([]);
  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [warehouseFilter, setWarehouseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  const fetchData = useCallback(async () => {
    const [stockRes, prodRes, whRes, branchRes] = await Promise.all([
      stockApi.list({
        limit: 200,
        product_id: productFilter === 'all' ? undefined : productFilter,
        warehouse_id: warehouseFilter === 'all' ? undefined : warehouseFilter,
        is_active: statusFilter === 'all' ? undefined : statusFilter === 'active',
      }),
      productApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      warehouseApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      branchApi.list({ limit: 100 }).catch(() => ({ data: [] })),
    ]);
    return {
      stocks: stockRes.data ?? [],
      products: prodRes.data ?? [],
      warehouses: whRes.data ?? [],
      branches: branchRes.data ?? [],
    };
  }, [productFilter, warehouseFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchData()
      .then((res) => {
        if (!active) return;
        setStocks(res.stocks);
        setProducts(res.products);
        setWarehouses(res.warehouses);
        setBranches(res.branches);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load stocks.');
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
      setStocks(res.stocks);
      setProducts(res.products);
      setWarehouses(res.warehouses);
      setBranches(res.branches);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load stocks.');
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses],
  );
  const branchMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches],
  );

  const filteredStocks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return stocks;
    return stocks.filter((s) => {
      const whName = warehouseMap.get(s.warehouse_id)?.name ?? '';
      return (
        (s.product?.name ?? '').toLowerCase().includes(q) ||
        (s.product?.sku ?? '').toLowerCase().includes(q) ||
        (s.variant?.name ?? '').toLowerCase().includes(q) ||
        (s.batch_number ?? '').toLowerCase().includes(q) ||
        (s.serial_number ?? '').toLowerCase().includes(q) ||
        whName.toLowerCase().includes(q)
      );
    });
  }, [stocks, search, warehouseMap]);

  const stats = useMemo(() => {
    let onHand = 0;
    let reserved = 0;
    let available = 0;
    for (const s of stocks) {
      onHand += Number(s.quantity_on_hand || 0);
      reserved += Number(s.quantity_reserved || 0);
      available += Number(s.quantity_available || 0);
    }
    return {
      lines: stocks.length,
      onHand,
      reserved,
      available,
    };
  }, [stocks]);

  async function handleBulkStatus(nextActive: boolean) {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      const updated = await Promise.all(
        selectedIds.map((id) =>
          stockApi.update(id, { is_active: nextActive }).then((r) => r.data),
        ),
      );
      const map = new Map(updated.map((s) => [s.id, s]));
      setStocks((prev) => prev.map((s) => map.get(s.id) ?? s));
      toast.success(
        nextActive ? 'Stocks activated' : 'Stocks deactivated',
        `${selectedIds.length} stock record(s) updated.`,
      );
      setSelectedIds([]);
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to update stocks.',
      );
    } finally {
      setActing(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      await Promise.all(selectedIds.map((id) => stockApi.remove(id)));
      const idSet = new Set(selectedIds);
      setStocks((prev) => prev.filter((s) => !idSet.has(s.id)));
      toast.success('Stocks deleted', `${selectedIds.length} stock record(s) removed.`);
      setSelectedIds([]);
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete stocks.',
      );
    } finally {
      setActing(false);
    }
  }

  const selectedSingle = useMemo(
    () =>
      selectedIds.length === 1
        ? stocks.find((s) => s.id === selectedIds[0]) ?? null
        : null,
    [selectedIds, stocks],
  );

  const tableActions: TableActionItem[] = [
    ...(selectedSingle
      ? [
          {
            label: 'Edit',
            onClick: () => router.push(`/inventory/stocks/${selectedSingle.id}`),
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

  const columns: DataTableColumn<StockResponse>[] = [
    {
      key: 'product',
      header: 'Product',
      render: (s) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
            {s.product?.name ?? s.product_id.slice(0, 8)}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            {s.product?.sku && <span className="font-mono">{s.product.sku}</span>}
            {s.variant && <span>· {s.variant.name}</span>}
          </div>
        </div>
      ),
    },
    {
      key: 'warehouse',
      header: 'Warehouse / Branch',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (s) => {
        const wh = warehouseMap.get(s.warehouse_id);
        const br = s.branch_id ? branchMap.get(s.branch_id) : null;
        return (
          <div>
            <div className="font-medium text-slate-800 dark:text-slate-200">
              {wh ? `${wh.code} — ${wh.name}` : s.warehouse_id.slice(0, 8)}
            </div>
            {br && <div className="text-[11px] text-slate-400">{br.name}</div>}
          </div>
        );
      },
    },
    {
      key: 'quantities',
      header: 'On Hand / Available',
      className: 'text-xs tabular-nums',
      render: (s) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
            {formatQty(s.quantity_available)} avail.
          </div>
          <div className="text-[11px] text-slate-400">
            On hand: {formatQty(s.quantity_on_hand)} · Reserved:{' '}
            {formatQty(s.quantity_reserved)}
          </div>
        </div>
      ),
    },
    {
      key: 'lot_serial',
      header: 'Batch / Serial',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (s) => {
        if (!s.batch_number && !s.serial_number) {
          return <span className="text-slate-400">—</span>;
        }
        return (
          <div className="space-y-0.5 font-mono text-[11px]">
            {s.batch_number && <div>Batch: {s.batch_number}</div>}
            {s.serial_number && <div>SN: {s.serial_number}</div>}
          </div>
        );
      },
    },
    {
      key: 'dates',
      header: 'Mfg / Expiry',
      className: 'text-xs tabular-nums text-slate-600 dark:text-slate-300',
      render: (s) => {
        if (!s.manufacture_date && !s.expiry_date) {
          return <span className="text-slate-400">—</span>;
        }
        return (
          <div className="space-y-0.5 text-[11px]">
            {s.manufacture_date && <div>Mfg: {s.manufacture_date}</div>}
            {s.expiry_date && <div>Exp: {s.expiry_date}</div>}
          </div>
        );
      },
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
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Stocks
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Track warehouse inventory quantities, batches, serial numbers, and expiry dates.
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
            href="/inventory/stocks/new"
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Stock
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
            Stock Lines
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {stats.lines}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total On Hand
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary dark:text-[#22D3EE]">
            {formatQty(stats.onHand)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Reserved
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {formatQty(stats.reserved)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Available
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatQty(stats.available)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by product, SKU, batch, serial, or warehouse..."
          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />
        <div className="w-52">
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
        <div className="w-52">
          <Select
            ariaLabel="Filter by warehouse"
            value={warehouseFilter}
            onChange={setWarehouseFilter}
            options={[
              { value: 'all', label: 'All warehouses' },
              ...warehouses.map((w) => ({ value: w.id, label: w.name })),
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
        rows={filteredStocks}
        columns={columns}
        loading={loading}
        loadingText="Loading stocks..."
        emptyText="No stock records found. Click + Add Stock to create one."
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        onRowClick={(s) => router.push(`/inventory/stocks/${s.id}`)}
        onReorder={(fromId, toId) =>
          setStocks((prev) => reorderList(prev, fromId, toId))
        }
      />
    </div>
  );
}

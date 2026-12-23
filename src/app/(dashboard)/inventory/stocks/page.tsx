'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ColumnVisibilityMenu } from '@/components/ui/DataTable';
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from '@/components/ui/OdooSearchBar';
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

const SORT_LABELS = {
  default: 'Default',
  avail_desc: 'Available (High–Low)',
  avail_asc: 'Available (Low–High)',
  expiry_asc: 'Expiry (Soonest)',
} as const;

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
  const [productFilters, setProductFilters] = useState<string[]>([]);
  const [warehouseFilters, setWarehouseFilters] = useState<string[]>([]);
  const [statusFilters, setStatusFilters] = useState<('active' | 'inactive')[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'product' | 'warehouse' | 'batch' | 'serial'; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<'none' | 'product' | 'warehouse' | 'status'>('none');
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState<keyof typeof SORT_LABELS>('default');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [visibleCols, setVisibleCols] = useState<string[]>([
    'product',
    'warehouse',
    'quantities',
    'lot_serial',
    'dates',
    'status',
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setActionsOpen(false);
      }
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stockRes, prodRes, whRes, branchRes] = await Promise.all([
        stockApi.list({ limit: 200 }),
        productApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        warehouseApi.list({ limit: 200 }).catch(() => ({ data: [] })),
        branchApi.list({ limit: 100 }).catch(() => ({ data: [] })),
      ]);
      setStocks(stockRes.data ?? []);
      setProducts(prodRes.data ?? []);
      setWarehouses(whRes.data ?? []);
      setBranches(branchRes.data ?? []);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load stocks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses]
  );
  const branchMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches]
  );

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const pid of productFilters) {
      const p = products.find((x) => x.id === pid);
      list.push({
        id: `prod-${pid}`,
        category: 'Product',
        label: p?.name ?? pid.slice(0, 8),
        group: 'filter',
        onRemove: () =>
          setProductFilters((prev) => prev.filter((x) => x !== pid)),
      });
    }
    for (const wid of warehouseFilters) {
      const w = warehouseMap.get(wid);
      list.push({
        id: `wh-${wid}`,
        category: 'Warehouse',
        label: w?.name ?? wid.slice(0, 8),
        group: 'filter',
        onRemove: () =>
          setWarehouseFilters((prev) => prev.filter((x) => x !== wid)),
      });
    }
    for (const st of statusFilters) {
      list.push({
        id: `status-${st}`,
        category: 'Status',
        label: st === 'active' ? 'Active' : 'Inactive',
        group: 'filter',
        onRemove: () =>
          setStatusFilters((prev) => prev.filter((x) => x !== st)),
      });
    }
    for (const token of searchTokens) {
      const cat =
        token.field === 'product'
          ? 'Product'
          : token.field === 'warehouse'
            ? 'Warehouse'
            : token.field === 'batch'
              ? 'Batch'
              : token.field === 'serial'
                ? 'Serial'
                : 'Search';
      list.push({
        id: token.id,
        category: cat,
        label: token.value,
        group: 'search',
        onRemove: () =>
          setSearchTokens((prev) => prev.filter((t) => t.id !== token.id)),
      });
    }
    if (groupBy !== 'none') {
      list.push({
        id: `groupby-${groupBy}`,
        category: 'Group By',
        label:
          groupBy === 'product'
            ? 'Product'
            : groupBy === 'warehouse'
              ? 'Warehouse'
              : 'Status',
        group: 'groupby',
        onRemove: () => setGroupBy('none'),
      });
    }
    return list;
  }, [
    productFilters,
    warehouseFilters,
    statusFilters,
    searchTokens,
    groupBy,
    products,
    warehouseMap,
  ]);

  const filterSections: SearchFilterSection[] = useMemo(
    () => [
      {
        title: 'Status',
        options: (['active', 'inactive'] as const).map((st) => ({
          id: st,
          label: st === 'active' ? 'Active' : 'Inactive',
          active: statusFilters.includes(st),
          onToggle: () =>
            setStatusFilters((prev) =>
              prev.includes(st) ? prev.filter((x) => x !== st) : [...prev, st]
            ),
        })),
      },
      ...(warehouses.length > 0
        ? [
            {
              title: 'Warehouse',
              options: warehouses.map((w) => ({
                id: w.id,
                label: w.name,
                active: warehouseFilters.includes(w.id),
                onToggle: () =>
                  setWarehouseFilters((prev) =>
                    prev.includes(w.id)
                      ? prev.filter((x) => x !== w.id)
                      : [...prev, w.id]
                  ),
              })),
            },
          ]
        : []),
      ...(products.length > 0
        ? [
            {
              title: 'Product',
              options: products.map((p) => ({
                id: p.id,
                label: p.name,
                active: productFilters.includes(p.id),
                onToggle: () =>
                  setProductFilters((prev) =>
                    prev.includes(p.id)
                      ? prev.filter((x) => x !== p.id)
                      : [...prev, p.id]
                  ),
              })),
            },
          ]
        : []),
    ],
    [statusFilters, warehouses, warehouseFilters, products, productFilters]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'product' | 'warehouse' | 'batch' | 'serial') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'product', label: 'Product / SKU', value: q, onSelect: () => addToken('product') },
      { key: 'warehouse', label: 'Warehouse', value: q, onSelect: () => addToken('warehouse') },
      { key: 'batch', label: 'Batch Number', value: q, onSelect: () => addToken('batch') },
      { key: 'serial', label: 'Serial Number', value: q, onSelect: () => addToken('serial') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setProductFilters([]);
    setWarehouseFilters([]);
    setStatusFilters([]);
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  const filteredStocks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = stocks.filter((s) => {
      if (productFilters.length > 0 && !productFilters.includes(s.product_id)) {
        return false;
      }
      if (warehouseFilters.length > 0 && !warehouseFilters.includes(s.warehouse_id)) {
        return false;
      }
      if (statusFilters.length > 0) {
        const key = s.is_active ? 'active' : 'inactive';
        if (!statusFilters.includes(key)) return false;
      }
      const whName = (warehouseMap.get(s.warehouse_id)?.name ?? '').toLowerCase();
      const prodStr = `${s.product?.name ?? ''} ${s.product?.sku ?? ''} ${s.variant?.name ?? ''}`.toLowerCase();
      for (const token of searchTokens) {
        const val = token.value.toLowerCase();
        if (token.field === 'product' && !prodStr.includes(val)) return false;
        if (token.field === 'warehouse' && !whName.includes(val)) return false;
        if (token.field === 'batch' && !(s.batch_number ?? '').toLowerCase().includes(val))
          return false;
        if (token.field === 'serial' && !(s.serial_number ?? '').toLowerCase().includes(val))
          return false;
        if (
          token.field === 'all' &&
          !prodStr.includes(val) &&
          !whName.includes(val) &&
          !(s.batch_number ?? '').toLowerCase().includes(val) &&
          !(s.serial_number ?? '').toLowerCase().includes(val)
        )
          return false;
      }
      if (!q) return true;
      return (
        prodStr.includes(q) ||
        whName.includes(q) ||
        (s.batch_number ?? '').toLowerCase().includes(q) ||
        (s.serial_number ?? '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'default') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'avail_desc') {
        return Number(b.quantity_available) - Number(a.quantity_available);
      }
      if (sortBy === 'avail_asc') {
        return Number(a.quantity_available) - Number(b.quantity_available);
      }
      return (a.expiry_date ?? '9999-12-31').localeCompare(
        b.expiry_date ?? '9999-12-31'
      );
    });
  }, [
    stocks,
    productFilters,
    warehouseFilters,
    statusFilters,
    searchTokens,
    search,
    sortBy,
    warehouseMap,
  ]);

  const groupedSections = useMemo(() => {
    if (groupBy === 'none') return null;
    const map = new Map<string, { key: string; label: string; items: StockResponse[] }>();
    for (const s of filteredStocks) {
      const key =
        groupBy === 'product'
          ? s.product_id
          : groupBy === 'warehouse'
            ? s.warehouse_id
            : s.is_active
              ? 'active'
              : 'inactive';
      const label =
        groupBy === 'product'
          ? s.product?.name ?? s.product_id.slice(0, 8)
          : groupBy === 'warehouse'
            ? warehouseMap.get(s.warehouse_id)?.name ?? s.warehouse_id.slice(0, 8)
            : s.is_active
              ? 'Active'
              : 'Inactive';
      const entry = map.get(key) ?? { key, label, items: [] };
      entry.items.push(s);
      map.set(key, entry);
    }
    return Array.from(map.values());
  }, [filteredStocks, groupBy, warehouseMap]);

  const stats = useMemo(() => {
    let onHand = 0;
    let reserved = 0;
    let available = 0;
    for (const s of stocks) {
      onHand += Number(s.quantity_on_hand || 0);
      reserved += Number(s.quantity_reserved || 0);
      available += Number(s.quantity_available || 0);
    }
    return { lines: stocks.length, onHand, reserved, available };
  }, [stocks]);

  const selectedStocks = useMemo(
    () => filteredStocks.filter((s) => selectedIds.includes(s.id)),
    [filteredStocks, selectedIds]
  );
  const allSelected =
    filteredStocks.length > 0 &&
    filteredStocks.every((s) => selectedIds.includes(s.id));

  function toggleSelectAll() {
    setSelectedIds(allSelected ? [] : filteredStocks.map((s) => s.id));
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setStocks((prev) => {
      const fromIndex = prev.findIndex((s) => s.id === fromId);
      const toIndex = prev.findIndex((s) => s.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  async function handleBulkStatus(nextActive: boolean) {
    if (selectedStocks.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedStocks.map((s) =>
          stockApi.update(s.id, { is_active: nextActive })
        )
      );
      toast.success(
        nextActive ? 'Stocks activated' : 'Stocks deactivated',
        `${selectedStocks.length} stock record(s) updated.`
      );
      await reload();
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to update stocks.'
      );
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedStocks.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(selectedStocks.map((s) => stockApi.remove(s.id)));
      toast.success('Stocks deleted', `${selectedStocks.length} stock record(s) removed.`);
      await reload();
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete stocks.'
      );
    } finally {
      setBulkBusy(false);
    }
  }

  function handleExportCsv() {
    if (filteredStocks.length === 0) return;
    const headers = [
      'Product',
      'SKU',
      'Variant',
      'Warehouse',
      'On Hand',
      'Reserved',
      'Available',
      'Batch',
      'Serial',
      'Mfg Date',
      'Expiry Date',
      'Status',
    ];
    const rows = filteredStocks.map((s) => [
      s.product?.name ?? '',
      s.product?.sku ?? '',
      s.variant?.name ?? '',
      warehouseMap.get(s.warehouse_id)?.name ?? s.warehouse_id,
      s.quantity_on_hand,
      s.quantity_reserved,
      s.quantity_available,
      s.batch_number ?? '',
      s.serial_number ?? '',
      s.manufacture_date ?? '',
      s.expiry_date ?? '',
      s.is_active ? 'Active' : 'Inactive',
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stocks.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleGroupCollapsed(key: string) {
    setCollapsedGroups((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function renderStockRow(s: StockResponse) {
    const isSelected = selectedIds.includes(s.id);
    const isDragged = draggedId === s.id;
    const isDragOver = dragOverId === s.id && draggedId !== s.id;
    const wh = warehouseMap.get(s.warehouse_id);
    const br = s.branch_id ? branchMap.get(s.branch_id) : null;

    return (
      <tr
        key={s.id}
        draggable
        onDragStart={() => setDraggedId(s.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== s.id) setDragOverId(s.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, s.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => router.push(`/inventory/stocks/${s.id}`)}
        className={`cursor-pointer transition ${
          isDragged ? 'opacity-50' : ''
        } ${
          isDragOver
            ? 'bg-primary/10 ring-2 ring-inset ring-primary/50 dark:bg-[#22D3EE]/15 dark:ring-[#22D3EE]/50'
            : isSelected
              ? 'bg-primary/5 dark:bg-[#22D3EE]/10'
              : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.03]'
        }`}
      >
        <td className="w-16 px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label={`Select stock for ${s.product?.name ?? s.id}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(s.id)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
            <span
              title="Drag to reorder"
              className="cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="9" cy="6" r="1.5" />
                <circle cx="15" cy="6" r="1.5" />
                <circle cx="9" cy="12" r="1.5" />
                <circle cx="15" cy="12" r="1.5" />
                <circle cx="9" cy="18" r="1.5" />
                <circle cx="15" cy="18" r="1.5" />
              </svg>
            </span>
          </div>
        </td>
        {showCol('product') && (
          <td className="px-5 py-3.5">
            <div className="font-medium text-slate-900 dark:text-[#F1F5F9]">
              {s.product?.name ?? s.product_id.slice(0, 8)}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              {s.product?.sku && <span className="font-mono">{s.product.sku}</span>}
              {s.variant && <span>· {s.variant.name}</span>}
            </div>
          </td>
        )}
        {showCol('warehouse') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="font-medium text-slate-800 dark:text-slate-200">
              {wh ? `${wh.code} — ${wh.name}` : s.warehouse_id.slice(0, 8)}
            </div>
            {br && <div className="text-[11px] text-slate-400">{br.name}</div>}
          </td>
        )}
        {showCol('quantities') && (
          <td className="px-5 py-3.5 text-xs tabular-nums">
            <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {formatQty(s.quantity_available)} avail.
            </div>
            <div className="text-[11px] text-slate-400">
              On hand: {formatQty(s.quantity_on_hand)} · Reserved: {formatQty(s.quantity_reserved)}
            </div>
          </td>
        )}
        {showCol('lot_serial') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {!s.batch_number && !s.serial_number ? (
              <span className="text-slate-400">—</span>
            ) : (
              <div className="space-y-0.5 font-mono text-[11px]">
                {s.batch_number && <div>Batch: {s.batch_number}</div>}
                {s.serial_number && <div>SN: {s.serial_number}</div>}
              </div>
            )}
          </td>
        )}
        {showCol('dates') && (
          <td className="px-5 py-3.5 text-xs tabular-nums text-slate-600 dark:text-slate-300">
            {!s.manufacture_date && !s.expiry_date ? (
              <span className="text-slate-400">—</span>
            ) : (
              <div className="space-y-0.5 text-[11px]">
                {s.manufacture_date && <div>Mfg: {s.manufacture_date}</div>}
                {s.expiry_date && <div>Exp: {s.expiry_date}</div>}
              </div>
            )}
          </td>
        )}
        {showCol('status') && (
          <td className="px-5 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                s.is_active
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
              }`}
            >
              {s.is_active ? 'Active' : 'Inactive'}
            </span>
          </td>
        )}
      </tr>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Stocks
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Track on-hand quantities, reserved stock, batch numbers, and expiry dates across warehouses.
        </p>
      </div>

      {/* Odoo-style Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/inventory/stocks/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Stock
          </Link>

          {selectedStocks.length > 0 && (
            <div ref={actionsRef} className="relative">
              <button
                type="button"
                onClick={() => setActionsOpen((v) => !v)}
                aria-expanded={actionsOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
              >
                <span>Actions ({selectedStocks.length})</span>
                <svg
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    actionsOpen ? 'rotate-180' : ''
                  }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {actionsOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full z-40 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]"
                >
                  {selectedStocks.length === 1 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActionsOpen(false);
                        router.push(`/inventory/stocks/${selectedStocks[0].id}`);
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                    >
                      Edit / View Detail
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={bulkBusy}
                    onClick={() => {
                      setActionsOpen(false);
                      handleBulkStatus(true);
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                  >
                    Activate Selected
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={bulkBusy}
                    onClick={() => {
                      setActionsOpen(false);
                      handleBulkStatus(false);
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                  >
                    Deactivate Selected
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={bulkBusy}
                    onClick={() => {
                      setActionsOpen(false);
                      handleBulkDelete();
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    Delete Selected
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-white/[0.08]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsOpen(false);
                      setSelectedIds([]);
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.06]"
                  >
                    Clear Selection
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center: Odoo Search Bar */}
        <div className="w-full min-w-[260px] flex-1 lg:max-w-xl">
          <OdooSearchBar
            query={search}
            onQueryChange={setSearch}
            facets={facets}
            filterSections={filterSections}
            groupByOptions={[
              {
                id: 'product',
                label: 'Product',
                active: groupBy === 'product',
                onToggle: () => {
                  setGroupBy((g) => (g === 'product' ? 'none' : 'product'));
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'warehouse',
                label: 'Warehouse',
                active: groupBy === 'warehouse',
                onToggle: () => {
                  setGroupBy((g) => (g === 'warehouse' ? 'none' : 'warehouse'));
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'status',
                label: 'Status',
                active: groupBy === 'status',
                onToggle: () => {
                  setGroupBy((g) => (g === 'status' ? 'none' : 'status'));
                  setCollapsedGroups([]);
                },
              },
            ]}
            fieldSuggestions={fieldSuggestions}
            onClearAll={clearAllSearch}
            placeholder="Search by product, SKU, batch, serial, or warehouse..."
          />
        </div>

        {/* Right: Export + Sort + Icon View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredStocks.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]"
          >
            <svg className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Export</span>
          </button>

          <div ref={sortRef} className="relative">
            <button
              type="button"
              onClick={() => setSortOpen((v) => !v)}
              aria-expanded={sortOpen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
                sortBy !== 'default'
                  ? 'border-primary/40 bg-primary/5 text-primary dark:border-[#22D3EE]/40 dark:bg-[#22D3EE]/10 dark:text-[#22D3EE]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]'
              }`}
            >
              <span>Sort: {SORT_LABELS[sortBy]}</span>
              <svg className={`h-3 w-3 transition-transform ${sortOpen ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {sortOpen && (
              <div className="absolute right-0 top-full z-40 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
                {(Object.keys(SORT_LABELS) as (keyof typeof SORT_LABELS)[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSortBy(key);
                      setSortOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                      sortBy === key
                        ? 'bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>{SORT_LABELS[key]}</span>
                    {sortBy === key && <span>✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="inline-flex h-9 items-center overflow-hidden rounded-xl border border-slate-200 bg-white p-0.5 dark:border-white/[0.1] dark:bg-[#080F1F]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                viewMode === 'list'
                  ? 'bg-primary text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              aria-label="Kanban view"
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                viewMode === 'kanban'
                  ? 'bg-primary text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </button>
          </div>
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

      {/* Table or Kanban */}
      {viewMode === 'list' && (
        <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 dark:border-white/[0.06]">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {filteredStocks.length} stock record(s)
            </span>
            <ColumnVisibilityMenu
              columns={[
                { key: 'product', label: 'Product' },
                { key: 'warehouse', label: 'Warehouse / Branch' },
                { key: 'quantities', label: 'On Hand / Available' },
                { key: 'lot_serial', label: 'Batch / Serial' },
                { key: 'dates', label: 'Mfg / Expiry' },
                { key: 'status', label: 'Status' },
              ]}
              visibleKeys={visibleCols}
              onChange={setVisibleCols}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-[#080F1F]/60 dark:text-slate-400">
                <tr>
                  <th className="w-16 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all stocks"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                    />
                  </th>
                  {showCol('product') && <th className="px-5 py-3">Product</th>}
                  {showCol('warehouse') && <th className="px-5 py-3">Warehouse / Branch</th>}
                  {showCol('quantities') && <th className="px-5 py-3">On Hand / Available</th>}
                  {showCol('lot_serial') && <th className="px-5 py-3">Batch / Serial</th>}
                  {showCol('dates') && <th className="px-5 py-3">Mfg / Expiry</th>}
                  {showCol('status') && <th className="px-5 py-3">Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={visibleCols.length + 1} className="px-5 py-3">
                        <div className="h-9 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.06]" />
                      </td>
                    </tr>
                  ))
                ) : filteredStocks.length === 0 ? (
                  <tr>
                    <td colSpan={visibleCols.length + 1} className="px-5 py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                      No stock records found. Click + Add Stock to create one.
                    </td>
                  </tr>
                ) : groupedSections ? (
                  groupedSections.map((group) => {
                    const isCollapsed = collapsedGroups.includes(group.key);
                    return (
                      <Fragment key={group.key}>
                        <tr
                          onClick={() => toggleGroupCollapsed(group.key)}
                          className="cursor-pointer bg-slate-50/90 hover:bg-slate-100/80 dark:bg-[#080F1F]/80 dark:hover:bg-[#080F1F]"
                        >
                          <td colSpan={visibleCols.length + 1} className="px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                            <span className="mr-2 inline-block">{isCollapsed ? '▸' : '▾'}</span>
                            {group.label} ({group.items.length})
                          </td>
                        </tr>
                        {!isCollapsed && group.items.map(renderStockRow)}
                      </Fragment>
                    );
                  })
                ) : (
                  filteredStocks.map(renderStockRow)
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div
        className={
          viewMode === 'kanban'
            ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
            : 'grid gap-4 sm:grid-cols-2 lg:hidden'
        }
      >
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]"
              />
            ))
          ) : filteredStocks.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35]">
              No stock records found.
            </div>
          ) : (
            filteredStocks.map((s) => {
              const wh = warehouseMap.get(s.warehouse_id);
              return (
                <div
                  key={s.id}
                  draggable
                  onDragStart={() => setDraggedId(s.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverId !== s.id) setDragOverId(s.id);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedId) moveRow(draggedId, s.id);
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onClick={() => router.push(`/inventory/stocks/${s.id}`)}
                  className={`cursor-pointer rounded-2xl border bg-white p-5 shadow-xs transition hover:border-primary/40 hover:shadow-md dark:bg-[#111C35] ${
                    dragOverId === s.id && draggedId !== s.id
                      ? 'border-primary ring-2 ring-primary/30'
                      : 'border-slate-200/80 dark:border-cyan-500/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                        {s.product?.name ?? s.product_id.slice(0, 8)}
                      </h3>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {wh ? `${wh.code} — ${wh.name}` : s.warehouse_id.slice(0, 8)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {formatQty(s.quantity_available)} avail.
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-3 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    <span>On hand: {formatQty(s.quantity_on_hand)}</span>
                    <span>Reserved: {formatQty(s.quantity_reserved)}</span>
                  </div>

                  {(s.batch_number || s.expiry_date) && (
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400 dark:border-white/[0.06]">
                      {s.batch_number && <span className="font-mono">Batch: {s.batch_number}</span>}
                      {s.expiry_date && <span>Exp: {s.expiry_date}</span>}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
    </div>
  );
}

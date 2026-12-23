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
  categoryApi,
  productApi,
  type CategoryResponse,
  type ProductResponse,
  type ProductType,
} from '@/services/inventory';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const TYPE_BADGE: Record<ProductType, string> = {
  storable:
    'bg-primary/10 text-primary border border-primary/20 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE] dark:border-[#22D3EE]/30',
  consumable:
    'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  service:
    'bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
};

const SORT_LABELS = {
  default: 'Default',
  name_asc: 'Name (A–Z)',
  price_desc: 'Price (High–Low)',
  price_asc: 'Price (Low–High)',
} as const;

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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilters, setTypeFilters] = useState<ProductType[]>([]);
  const [categoryFilters, setCategoryFilters] = useState<string[]>([]);
  const [statusFilters, setStatusFilters] = useState<('active' | 'inactive')[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'name' | 'sku' | 'barcode' | 'category'; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<'none' | 'type' | 'category' | 'status'>('none');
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
    'type',
    'category',
    'unit',
    'pricing',
    'tracking',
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
      const [prodRes, catRes] = await Promise.all([
        productApi.list({ limit: 200 }),
        categoryApi.list({ limit: 200, is_active: true }).catch(() => ({ data: [] })),
      ]);
      setProducts(prodRes.data ?? []);
      setCategories(catRes.data ?? []);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const t of typeFilters) {
      list.push({
        id: `type-${t}`,
        category: 'Type',
        label: t.charAt(0).toUpperCase() + t.slice(1),
        group: 'filter',
        onRemove: () => setTypeFilters((prev) => prev.filter((x) => x !== t)),
      });
    }
    for (const cid of categoryFilters) {
      const cat = categories.find((c) => c.id === cid);
      list.push({
        id: `cat-${cid}`,
        category: 'Category',
        label: cat?.name ?? cid.slice(0, 8),
        group: 'filter',
        onRemove: () =>
          setCategoryFilters((prev) => prev.filter((x) => x !== cid)),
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
        token.field === 'name'
          ? 'Name'
          : token.field === 'sku'
            ? 'SKU'
            : token.field === 'barcode'
              ? 'Barcode'
              : token.field === 'category'
                ? 'Category'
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
          groupBy === 'type'
            ? 'Product Type'
            : groupBy === 'category'
              ? 'Category'
              : 'Status',
        group: 'groupby',
        onRemove: () => setGroupBy('none'),
      });
    }
    return list;
  }, [typeFilters, categoryFilters, statusFilters, searchTokens, groupBy, categories]);

  const filterSections: SearchFilterSection[] = useMemo(
    () => [
      {
        title: 'Product Type',
        options: (['storable', 'consumable', 'service'] as ProductType[]).map((t) => ({
          id: t,
          label: t.charAt(0).toUpperCase() + t.slice(1),
          active: typeFilters.includes(t),
          onToggle: () =>
            setTypeFilters((prev) =>
              prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
            ),
        })),
      },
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
      ...(categories.length > 0
        ? [
            {
              title: 'Category',
              options: categories.map((c) => ({
                id: c.id,
                label: c.name,
                active: categoryFilters.includes(c.id),
                onToggle: () =>
                  setCategoryFilters((prev) =>
                    prev.includes(c.id)
                      ? prev.filter((x) => x !== c.id)
                      : [...prev, c.id]
                  ),
              })),
            },
          ]
        : []),
    ],
    [typeFilters, statusFilters, categories, categoryFilters]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'name' | 'sku' | 'barcode' | 'category') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'name', label: 'Product Name', value: q, onSelect: () => addToken('name') },
      { key: 'sku', label: 'SKU', value: q, onSelect: () => addToken('sku') },
      { key: 'barcode', label: 'Barcode', value: q, onSelect: () => addToken('barcode') },
      { key: 'category', label: 'Category', value: q, onSelect: () => addToken('category') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setTypeFilters([]);
    setCategoryFilters([]);
    setStatusFilters([]);
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (typeFilters.length > 0 && !typeFilters.includes(p.product_type)) return false;
      if (categoryFilters.length > 0) {
        if (!p.category_id || !categoryFilters.includes(p.category_id)) return false;
      }
      if (statusFilters.length > 0) {
        const key = p.is_active ? 'active' : 'inactive';
        if (!statusFilters.includes(key)) return false;
      }
      for (const token of searchTokens) {
        const val = token.value.toLowerCase();
        if (token.field === 'name' && !p.name.toLowerCase().includes(val)) return false;
        if (token.field === 'sku' && !p.sku.toLowerCase().includes(val)) return false;
        if (token.field === 'barcode' && !(p.barcode ?? '').toLowerCase().includes(val))
          return false;
        if (
          token.field === 'category' &&
          !(p.category?.name ?? '').toLowerCase().includes(val)
        )
          return false;
        if (
          token.field === 'all' &&
          !p.name.toLowerCase().includes(val) &&
          !p.sku.toLowerCase().includes(val) &&
          !(p.barcode ?? '').toLowerCase().includes(val) &&
          !(p.category?.name ?? '').toLowerCase().includes(val)
        )
          return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode ?? '').toLowerCase().includes(q) ||
        (p.category?.name ?? '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'default') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'price_desc') return Number(b.sale_price) - Number(a.sale_price);
      return Number(a.sale_price) - Number(b.sale_price);
    });
  }, [products, typeFilters, categoryFilters, statusFilters, searchTokens, search, sortBy]);

  const groupedSections = useMemo(() => {
    if (groupBy === 'none') return null;
    const map = new Map<string, { key: string; label: string; items: ProductResponse[] }>();
    for (const p of filteredProducts) {
      const key =
        groupBy === 'type'
          ? p.product_type
          : groupBy === 'category'
            ? p.category_id ?? 'uncategorized'
            : p.is_active
              ? 'active'
              : 'inactive';
      const label =
        groupBy === 'type'
          ? p.product_type.charAt(0).toUpperCase() + p.product_type.slice(1)
          : groupBy === 'category'
            ? p.category?.name ?? 'Uncategorized'
            : p.is_active
              ? 'Active'
              : 'Inactive';
      const entry = map.get(key) ?? { key, label, items: [] };
      entry.items.push(p);
      map.set(key, entry);
    }
    return Array.from(map.values());
  }, [filteredProducts, groupBy]);

  const stats = useMemo(() => {
    const total = products.length;
    const active = products.filter((p) => p.is_active).length;
    const storable = products.filter((p) => p.product_type === 'storable').length;
    return { total, active, storable, other: total - storable };
  }, [products]);

  const selectedProducts = useMemo(
    () => filteredProducts.filter((p) => selectedIds.includes(p.id)),
    [filteredProducts, selectedIds]
  );

  const allSelected =
    filteredProducts.length > 0 &&
    filteredProducts.every((p) => selectedIds.includes(p.id));

  function toggleSelectAll() {
    setSelectedIds(allSelected ? [] : filteredProducts.map((p) => p.id));
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setProducts((prev) => {
      const fromIndex = prev.findIndex((p) => p.id === fromId);
      const toIndex = prev.findIndex((p) => p.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  async function handleBulkStatus(nextActive: boolean) {
    if (selectedProducts.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedProducts.map((p) =>
          productApi.update(p.id, { is_active: nextActive })
        )
      );
      toast.success(
        nextActive ? 'Products activated' : 'Products deactivated',
        `${selectedProducts.length} product(s) updated.`
      );
      await reload();
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to update products.'
      );
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedProducts.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(selectedProducts.map((p) => productApi.remove(p.id)));
      toast.success('Products deleted', `${selectedProducts.length} product(s) removed.`);
      await reload();
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete products.'
      );
    } finally {
      setBulkBusy(false);
    }
  }

  function handleExportCsv() {
    if (filteredProducts.length === 0) return;
    const headers = ['Name', 'SKU', 'Barcode', 'Type', 'Category', 'Unit', 'Cost', 'Sale', 'Status'];
    const rows = filteredProducts.map((p) => [
      p.name,
      p.sku,
      p.barcode ?? '',
      p.product_type,
      p.category?.name ?? '',
      p.unit ? `${p.unit.name} (${p.unit.symbol})` : '',
      p.cost_price,
      p.sale_price,
      p.is_active ? 'Active' : 'Inactive',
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
    a.download = 'products.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleGroupCollapsed(key: string) {
    setCollapsedGroups((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function renderProductRow(p: ProductResponse) {
    const isSelected = selectedIds.includes(p.id);
    const isDragged = draggedId === p.id;
    const isDragOver = dragOverId === p.id && draggedId !== p.id;
    const tags = [
      p.track_batch && 'Batch',
      p.track_expiry && 'Expiry',
      p.track_serial && 'Serial',
    ].filter(Boolean) as string[];

    return (
      <tr
        key={p.id}
        draggable
        onDragStart={() => setDraggedId(p.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== p.id) setDragOverId(p.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, p.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => router.push(`/inventory/products/${p.id}`)}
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
              aria-label={`Select product ${p.name}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(p.id)}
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
          </td>
        )}
        {showCol('type') && (
          <td className="px-5 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                TYPE_BADGE[p.product_type] ?? TYPE_BADGE.storable
              }`}
            >
              {p.product_type}
            </span>
          </td>
        )}
        {showCol('category') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {p.category?.name ?? '—'}
          </td>
        )}
        {showCol('unit') && (
          <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {p.unit ? `${p.unit.name} (${p.unit.symbol})` : '—'}
          </td>
        )}
        {showCol('pricing') && (
          <td className="px-5 py-3.5 text-xs tabular-nums">
            <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {formatMoney(p.sale_price)}
            </div>
            <div className="text-[11px] text-slate-400">
              Cost: {formatMoney(p.cost_price)}
            </div>
          </td>
        )}
        {showCol('tracking') && (
          <td className="px-5 py-3.5">
            {tags.length === 0 ? (
              <span className="text-xs text-slate-400">—</span>
            ) : (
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
            )}
          </td>
        )}
        {showCol('status') && (
          <td className="px-5 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                p.is_active
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
              }`}
            >
              {p.is_active ? 'Active' : 'Inactive'}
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
          Products
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Manage product catalog, SKUs, barcodes, pricing, and tracking policies.
        </p>
      </div>

      {/* Odoo-style Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/inventory/products/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Product
          </Link>

          {selectedProducts.length > 0 && (
            <div ref={actionsRef} className="relative">
              <button
                type="button"
                onClick={() => setActionsOpen((v) => !v)}
                aria-expanded={actionsOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
              >
                <span>Actions ({selectedProducts.length})</span>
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
                  {selectedProducts.length === 1 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActionsOpen(false);
                        router.push(`/inventory/products/${selectedProducts[0].id}`);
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
                id: 'type',
                label: 'Product Type',
                active: groupBy === 'type',
                onToggle: () => {
                  setGroupBy((g) => (g === 'type' ? 'none' : 'type'));
                  setCollapsedGroups([]);
                },
              },
              {
                id: 'category',
                label: 'Category',
                active: groupBy === 'category',
                onToggle: () => {
                  setGroupBy((g) => (g === 'category' ? 'none' : 'category'));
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
            placeholder="Search by product name, SKU, barcode, or category..."
          />
        </div>

        {/* Right: Export + Sort + Icon View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredProducts.length === 0}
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
              <div className="absolute right-0 top-full z-40 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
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

      {/* Table or Kanban */}
      {viewMode === 'list' && (
        <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 dark:border-white/[0.06]">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {filteredProducts.length} product(s)
            </span>
            <ColumnVisibilityMenu
              columns={[
                { key: 'product', label: 'Product' },
                { key: 'type', label: 'Type' },
                { key: 'category', label: 'Category' },
                { key: 'unit', label: 'Unit' },
                { key: 'pricing', label: 'Cost / Sale' },
                { key: 'tracking', label: 'Tracking' },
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
                      aria-label="Select all products"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                    />
                  </th>
                  {showCol('product') && <th className="px-5 py-3">Product</th>}
                  {showCol('type') && <th className="px-5 py-3">Type</th>}
                  {showCol('category') && <th className="px-5 py-3">Category</th>}
                  {showCol('unit') && <th className="px-5 py-3">Unit</th>}
                  {showCol('pricing') && <th className="px-5 py-3">Cost / Sale</th>}
                  {showCol('tracking') && <th className="px-5 py-3">Tracking</th>}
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
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={visibleCols.length + 1} className="px-5 py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                      No products found. Click + Add Product to create one.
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
                        {!isCollapsed && group.items.map(renderProductRow)}
                      </Fragment>
                    );
                  })
                ) : (
                  filteredProducts.map(renderProductRow)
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
          ) : filteredProducts.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35]">
              No products found.
            </div>
          ) : (
            filteredProducts.map((p) => (
              <div
                key={p.id}
                draggable
                onDragStart={() => setDraggedId(p.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverId !== p.id) setDragOverId(p.id);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedId) moveRow(draggedId, p.id);
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onClick={() => router.push(`/inventory/products/${p.id}`)}
                className={`cursor-pointer rounded-2xl border bg-white p-5 shadow-xs transition hover:border-primary/40 hover:shadow-md dark:bg-[#111C35] ${
                  dragOverId === p.id && draggedId !== p.id
                    ? 'border-primary ring-2 ring-primary/30'
                    : 'border-slate-200/80 dark:border-cyan-500/15'
                }`}
              >
                <div className="flex items-start gap-3">
                  {p.image_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={p.image_url}
                      alt={p.name}
                      className="h-12 w-12 shrink-0 rounded-xl border border-slate-200/80 object-cover dark:border-white/10"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-100 text-xs font-semibold text-slate-400 dark:border-white/10 dark:bg-white/[0.04]">
                      {p.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                        {p.name}
                      </h3>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          TYPE_BADGE[p.product_type] ?? TYPE_BADGE.storable
                        }`}
                      >
                        {p.product_type}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                      {p.sku}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-white/[0.06]">
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {formatMoney(p.sale_price)}
                    </span>
                    <span className="ml-2 text-[11px] text-slate-400">
                      {p.category?.name ?? 'Uncategorized'}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      p.is_active
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                    }`}
                  >
                    {p.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
    </div>
  );
}

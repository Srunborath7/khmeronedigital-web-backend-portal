'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { ColumnVisibilityMenu } from '@/components/ui/DataTable';
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from '@/components/ui/OdooSearchBar';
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

const SORT_LABELS = {
  default: 'Default',
  name_asc: 'Name (A–Z)',
  name_desc: 'Name (Z–A)',
} as const;

export default function InventoryVariantsPage() {
  const router = useRouter();
  const [variants, setVariants] = useState<ProductVariantResponse[]>([]);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [productFilters, setProductFilters] = useState<string[]>([]);
  const [statusFilters, setStatusFilters] = useState<('active' | 'inactive')[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    { id: string; field: 'all' | 'name' | 'product'; value: string }[]
  >([]);
  const [groupBy, setGroupBy] = useState<'none' | 'product' | 'status'>('none');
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
    'name',
    'product',
    'attributes',
    'status',
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

  // Quick-add bar (no modal)
  const [showAdd, setShowAdd] = useState(false);
  const [addProductId, setAddProductId] = useState('');
  const [addName, setAddName] = useState('');
  const [addAttrs, setAddAttrs] = useState('');
  const [adding, setAdding] = useState(false);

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
      const [varRes, prodRes] = await Promise.all([
        productVariantApi.list({ limit: 200 }),
        productApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      ]);
      setVariants(varRes.data ?? []);
      setProducts(prodRes.data ?? []);
      setSelectedIds([]);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load product variants.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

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
      list.push({
        id: token.id,
        category:
          token.field === 'name'
            ? 'Variant'
            : token.field === 'product'
              ? 'Product'
              : 'Search',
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
        label: groupBy === 'product' ? 'Product' : 'Status',
        group: 'groupby',
        onRemove: () => setGroupBy('none'),
      });
    }
    return list;
  }, [productFilters, statusFilters, searchTokens, groupBy, products]);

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
    [statusFilters, products, productFilters]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (field: 'name' | 'product') => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'name', label: 'Variant Name', value: q, onSelect: () => addToken('name') },
      { key: 'product', label: 'Product / SKU', value: q, onSelect: () => addToken('product') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setProductFilters([]);
    setStatusFilters([]);
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  const filteredVariants = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = variants.filter((v) => {
      if (productFilters.length > 0 && !productFilters.includes(v.product_id)) {
        return false;
      }
      if (statusFilters.length > 0) {
        const key = v.is_active ? 'active' : 'inactive';
        if (!statusFilters.includes(key)) return false;
      }
      for (const token of searchTokens) {
        const val = token.value.toLowerCase();
        if (token.field === 'name' && !v.name.toLowerCase().includes(val)) return false;
        if (
          token.field === 'product' &&
          !(v.product?.name ?? '').toLowerCase().includes(val) &&
          !(v.product?.sku ?? '').toLowerCase().includes(val)
        )
          return false;
        if (
          token.field === 'all' &&
          !v.name.toLowerCase().includes(val) &&
          !(v.product?.name ?? '').toLowerCase().includes(val) &&
          !(v.product?.sku ?? '').toLowerCase().includes(val)
        )
          return false;
      }
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        (v.product?.name ?? '').toLowerCase().includes(q) ||
        (v.product?.sku ?? '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'default') return list;
    return [...list].sort((a, b) =>
      sortBy === 'name_asc'
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name)
    );
  }, [variants, productFilters, statusFilters, searchTokens, search, sortBy]);

  const groupedSections = useMemo(() => {
    if (groupBy === 'none') return null;
    const map = new Map<string, { key: string; label: string; items: ProductVariantResponse[] }>();
    for (const v of filteredVariants) {
      const key =
        groupBy === 'product'
          ? v.product_id
          : v.is_active
            ? 'active'
            : 'inactive';
      const label =
        groupBy === 'product'
          ? v.product?.name ?? v.product_id.slice(0, 8)
          : v.is_active
            ? 'Active'
            : 'Inactive';
      const entry = map.get(key) ?? { key, label, items: [] };
      entry.items.push(v);
      map.set(key, entry);
    }
    return Array.from(map.values());
  }, [filteredVariants, groupBy]);

  const stats = useMemo(() => {
    const total = variants.length;
    const active = variants.filter((v) => v.is_active).length;
    return { total, active, inactive: total - active };
  }, [variants]);

  const selectedVariants = useMemo(
    () => filteredVariants.filter((v) => selectedIds.includes(v.id)),
    [filteredVariants, selectedIds]
  );
  const allSelected =
    filteredVariants.length > 0 &&
    filteredVariants.every((v) => selectedIds.includes(v.id));

  function toggleSelectAll() {
    setSelectedIds(allSelected ? [] : filteredVariants.map((v) => v.id));
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function moveRow(fromId: string, toId: string) {
    if (fromId === toId) return;
    setVariants((prev) => {
      const fromIndex = prev.findIndex((v) => v.id === fromId);
      const toIndex = prev.findIndex((v) => v.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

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
        err instanceof ApiError ? err.message : 'Unable to create variant.'
      );
    } finally {
      setAdding(false);
    }
  }

  async function handleBulkStatus(nextActive: boolean) {
    if (selectedVariants.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedVariants.map((v) =>
          productVariantApi.update(v.id, { is_active: nextActive })
        )
      );
      toast.success(
        nextActive ? 'Variants activated' : 'Variants deactivated',
        `${selectedVariants.length} variant(s) updated.`
      );
      await reload();
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to update variants.'
      );
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedVariants.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(selectedVariants.map((v) => productVariantApi.remove(v.id)));
      toast.success('Variants deleted', `${selectedVariants.length} variant(s) removed.`);
      await reload();
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete variants.'
      );
    } finally {
      setBulkBusy(false);
    }
  }

  function handleExportCsv() {
    if (filteredVariants.length === 0) return;
    const headers = ['Variant', 'Product', 'SKU', 'Attributes', 'Status'];
    const rows = filteredVariants.map((v) => [
      v.name,
      v.product?.name ?? '',
      v.product?.sku ?? '',
      Object.entries(v.attributes ?? {})
        .map(([k, val]) => `${k}: ${val}`)
        .join(', '),
      v.is_active ? 'Active' : 'Inactive',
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
    a.download = 'product-variants.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleGroupCollapsed(key: string) {
    setCollapsedGroups((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function renderVariantRow(v: ProductVariantResponse) {
    const isSelected = selectedIds.includes(v.id);
    const isDragged = draggedId === v.id;
    const isDragOver = dragOverId === v.id && draggedId !== v.id;
    const entries = Object.entries(v.attributes ?? {});

    return (
      <tr
        key={v.id}
        draggable
        onDragStart={() => setDraggedId(v.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverId !== v.id) setDragOverId(v.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedId) moveRow(draggedId, v.id);
          setDraggedId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverId(null);
        }}
        onClick={() => router.push(`/inventory/products/${v.product_id}`)}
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
              aria-label={`Select variant ${v.name}`}
              checked={isSelected}
              onChange={() => toggleSelectOne(v.id)}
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
        {showCol('name') && (
          <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-[#F1F5F9]">
            {v.name}
          </td>
        )}
        {showCol('product') && (
          <td className="px-5 py-3.5">
            {v.product ? (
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
            )}
          </td>
        )}
        {showCol('attributes') && (
          <td className="px-5 py-3.5">
            {entries.length === 0 ? (
              <span className="text-xs text-slate-400">—</span>
            ) : (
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
            )}
          </td>
        )}
        {showCol('status') && (
          <td className="px-5 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                v.is_active
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
              }`}
            >
              {v.is_active ? 'Active' : 'Inactive'}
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
          Product Variants
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Manage product attributes, SKUs, barcodes, and variant pricing.
        </p>
      </div>

      {/* Odoo-style Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAdd((prev) => !prev)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            {showAdd ? 'Close' : '+ Add Variant'}
          </button>

          {selectedVariants.length > 0 && (
            <div ref={actionsRef} className="relative">
              <button
                type="button"
                onClick={() => setActionsOpen((v) => !v)}
                aria-expanded={actionsOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
              >
                <span>Actions ({selectedVariants.length})</span>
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
                  {selectedVariants.length === 1 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActionsOpen(false);
                        router.push(`/inventory/products/${selectedVariants[0].product_id}`);
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                    >
                      Open Parent Product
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
            placeholder="Search by variant name, product, or SKU..."
          />
        </div>

        {/* Right: Export + Sort + Icon View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredVariants.length === 0}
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
              <div className="absolute right-0 top-full z-40 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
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

      {/* Table or Kanban */}
      {viewMode === 'list' && (
        <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 dark:border-white/[0.06]">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {filteredVariants.length} variant(s)
            </span>
            <ColumnVisibilityMenu
              columns={[
                { key: 'name', label: 'Variant' },
                { key: 'product', label: 'Product' },
                { key: 'attributes', label: 'Attributes' },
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
                      aria-label="Select all variants"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                    />
                  </th>
                  {showCol('name') && <th className="px-5 py-3">Variant</th>}
                  {showCol('product') && <th className="px-5 py-3">Product</th>}
                  {showCol('attributes') && <th className="px-5 py-3">Attributes</th>}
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
                ) : filteredVariants.length === 0 ? (
                  <tr>
                    <td colSpan={visibleCols.length + 1} className="px-5 py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                      No product variants found. Click + Add Variant to create one.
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
                        {!isCollapsed && group.items.map(renderVariantRow)}
                      </Fragment>
                    );
                  })
                ) : (
                  filteredVariants.map(renderVariantRow)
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
          ) : filteredVariants.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35]">
              No product variants found.
            </div>
          ) : (
            filteredVariants.map((v) => {
              const entries = Object.entries(v.attributes ?? {});
              return (
                <div
                  key={v.id}
                  draggable
                  onDragStart={() => setDraggedId(v.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverId !== v.id) setDragOverId(v.id);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedId) moveRow(draggedId, v.id);
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onClick={() => router.push(`/inventory/products/${v.product_id}`)}
                  className={`cursor-pointer rounded-2xl border bg-white p-5 shadow-xs transition hover:border-primary/40 hover:shadow-md dark:bg-[#111C35] ${
                    dragOverId === v.id && draggedId !== v.id
                      ? 'border-primary ring-2 ring-primary/30'
                      : 'border-slate-200/80 dark:border-cyan-500/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                        {v.name}
                      </h3>
                      {v.product && (
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {v.product.name} · <span className="font-mono">{v.product.sku}</span>
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        v.is_active
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                      }`}
                    >
                      {v.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  {entries.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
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
                  )}
                </div>
              );
            })
          )}
        </div>
    </div>
  );
}

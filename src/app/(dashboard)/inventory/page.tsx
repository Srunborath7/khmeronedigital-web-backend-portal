'use client';

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { NavIcon } from '@/components/dashboard/DashboardIcons';
import { ColumnVisibilityMenu } from '@/components/ui/DataTable';
import {
  OdooSearchBar,
  type SearchFacet,
  type SearchFieldSuggestion,
  type SearchFilterSection,
} from '@/components/ui/OdooSearchBar';
import {
  brandApi,
  categoryApi,
  productApi,
  productDetailApi,
  productVariantApi,
  stockApi,
  unitApi,
  type BrandResponse,
  type CategoryResponse,
  type ProductDetailResponse,
  type ProductResponse,
  type ProductType,
  type ProductVariantResponse,
  type StockResponse,
} from '@/services/inventory';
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
  stock_desc: 'Stock (High–Low)',
  price_desc: 'Price (High–Low)',
} as const;

function formatMoney(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '$0.00';
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

interface InventoryRow {
  product: ProductResponse;
  detail: ProductDetailResponse | null;
  onHand: number;
  reserved: number;
  variantCount: number;
}

export default function InventoryPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'modules' | 'catalog'>('modules');

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [details, setDetails] = useState<ProductDetailResponse[]>([]);
  const [variants, setVariants] = useState<ProductVariantResponse[]>([]);
  const [stocks, setStocks] = useState<StockResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [brands, setBrands] = useState<BrandResponse[]>([]);
  const [unitCount, setUnitCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilters, setTypeFilters] = useState<ProductType[]>([]);
  const [categoryFilters, setCategoryFilters] = useState<string[]>([]);
  const [brandFilters, setBrandFilters] = useState<string[]>([]);
  const [statusFilters, setStatusFilters] = useState<('active' | 'inactive')[]>([]);
  const [searchTokens, setSearchTokens] = useState<
    {
      id: string;
      field: 'all' | 'name' | 'sku' | 'barcode' | 'brand' | 'model' | 'origin';
      value: string;
    }[]
  >([]);
  const [groupBy, setGroupBy] = useState<
    'none' | 'type' | 'category' | 'brand' | 'status'
  >('none');
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);

  const [sortBy, setSortBy] = useState<keyof typeof SORT_LABELS>('default');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');

  const [visibleCols, setVisibleCols] = useState<string[]>([
    'product',
    'type',
    'category',
    'detail',
    'variants',
    'stock',
    'pricing',
    'status',
  ]);
  const showCol = (key: string) => visibleCols.includes(key);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      productApi.list({ limit: 500 }),
      productDetailApi.list({ limit: 500 }).catch(() => ({ data: [] })),
      productVariantApi.list({ limit: 500 }).catch(() => ({ data: [] })),
      stockApi.list({ limit: 500 }).catch(() => ({ data: [] })),
      categoryApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      brandApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      unitApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ])
      .then(([prodRes, detailRes, varRes, stockRes, catRes, brandRes, unitRes]) => {
        if (!active) return;
        setProducts(prodRes.data ?? []);
        setDetails(detailRes.data ?? []);
        setVariants(varRes.data ?? []);
        setStocks(stockRes.data ?? []);
        setCategories(catRes.data ?? []);
        setBrands(brandRes.data ?? []);
        setUnitCount((unitRes.data ?? []).length);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load inventory.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const detailByProduct = useMemo(() => {
    const map = new Map<string, ProductDetailResponse>();
    for (const d of details) map.set(d.product_id, d);
    return map;
  }, [details]);

  const stockByProduct = useMemo(() => {
    const map = new Map<string, { onHand: number; reserved: number }>();
    for (const s of stocks) {
      const prev = map.get(s.product_id) ?? { onHand: 0, reserved: 0 };
      prev.onHand += Number(s.quantity_on_hand ?? 0);
      prev.reserved += Number(s.quantity_reserved ?? 0);
      map.set(s.product_id, prev);
    }
    return map;
  }, [stocks]);

  const variantCountByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of variants) {
      map.set(v.product_id, (map.get(v.product_id) ?? 0) + 1);
    }
    return map;
  }, [variants]);

  const rows: InventoryRow[] = useMemo(
    () =>
      products.map((p) => {
        const st = stockByProduct.get(p.id) ?? { onHand: 0, reserved: 0 };
        return {
          product: p,
          detail: detailByProduct.get(p.id) ?? null,
          onHand: st.onHand,
          reserved: st.reserved,
          variantCount: variantCountByProduct.get(p.id) ?? 0,
        };
      }),
    [products, detailByProduct, stockByProduct, variantCountByProduct]
  );

  const stats = useMemo(() => {
    let totalOnHand = 0;
    let lowStock = 0;
    let withDetails = 0;
    for (const r of rows) {
      totalOnHand += r.onHand;
      if (r.detail) withDetails += 1;
      const threshold = r.product.low_stock_threshold;
      if (
        r.product.product_type === 'storable' &&
        threshold !== null &&
        r.onHand <= threshold
      ) {
        lowStock += 1;
      }
    }
    return {
      totalProducts: rows.length,
      totalOnHand,
      lowStock,
      withDetails,
    };
  }, [rows]);

  const modules = useMemo(
    () => [
      {
        id: 'catalog',
        title: 'Inventory Catalog',
        badge: 'View Only',
        count: `${products.length} items`,
        description:
          'Read-only unified view of products, product details, variants, and stock levels.',
        icon: 'boxes' as const,
        accent:
          'bg-cyan-50 text-cyan-600 ring-cyan-200/70 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/30',
        onClick: () => setActiveTab('catalog'),
      },
      {
        id: 'products',
        title: 'Products',
        count: `${products.length} products`,
        description:
          'Manage product catalog, SKUs, barcodes, pricing, details, and tracking policies.',
        href: '/inventory/products',
        icon: 'package' as const,
        accent:
          'bg-primary/10 text-primary ring-primary/20 dark:bg-primary/20 dark:text-sky-300 dark:ring-sky-400/30',
      },
      {
        id: 'variants',
        title: 'Product Variants',
        count: `${variants.length} variants`,
        description:
          'Manage size, color, and packaging attribute variations across products.',
        href: '/inventory/variants',
        icon: 'layers' as const,
        accent:
          'bg-indigo-50 text-indigo-600 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30',
      },
      {
        id: 'stocks',
        title: 'Stocks',
        count: `${stats.totalOnHand.toLocaleString()} on hand`,
        description:
          'Track on-hand and reserved quantities, batches, serial numbers, and expiry dates.',
        href: '/inventory/stocks',
        icon: 'archive' as const,
        accent:
          'bg-emerald-50 text-emerald-600 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
      },
      {
        id: 'categories-brands',
        title: 'Categories & Brands',
        count: `${categories.length} cat · ${brands.length} brands`,
        description:
          'Organize products into structured categories and brands in Inventory Settings.',
        href: '/inventory/setting',
        icon: 'tags' as const,
        accent:
          'bg-amber-50 text-amber-600 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
      },
      {
        id: 'units',
        title: 'Units of Measure',
        count: `${unitCount} units`,
        description:
          'Configure units and symbols such as pcs, box, kg, and L for product quantities.',
        href: '/inventory/setting',
        icon: 'ruler' as const,
        accent:
          'bg-sky-50 text-sky-600 ring-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30',
      },
      {
        id: 'warehouses',
        title: 'Warehouses',
        description:
          'Manage main, branch, transit, cold storage, and virtual warehouse locations.',
        href: '/organization/warehouse',
        icon: 'warehouse' as const,
        accent:
          'bg-violet-50 text-violet-600 ring-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30',
      },
      {
        id: 'suppliers',
        title: 'Suppliers',
        description:
          'Manage vendors, supplier contacts, and supplier type classifications.',
        href: '/suppliers',
        icon: 'truck' as const,
        accent:
          'bg-teal-50 text-teal-600 ring-teal-200/70 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30',
      },
      {
        id: 'settings',
        title: 'Inventory Settings',
        description:
          'Configure costing method, SKU & barcode auto-generation, thresholds, and defaults.',
        href: '/inventory/setting',
        icon: 'settings' as const,
        accent:
          'bg-slate-100 text-slate-600 ring-slate-200/80 dark:bg-white/10 dark:text-slate-300 dark:ring-white/15',
      },
    ],
    [
      products.length,
      variants.length,
      stats.totalOnHand,
      categories.length,
      brands.length,
      unitCount,
    ]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => {
      const p = r.product;
      const d = r.detail;
      if (typeFilters.length > 0 && !typeFilters.includes(p.product_type)) {
        return false;
      }
      if (categoryFilters.length > 0) {
        if (!p.category_id || !categoryFilters.includes(p.category_id)) {
          return false;
        }
      }
      if (brandFilters.length > 0) {
        if (!d?.brand_id || !brandFilters.includes(d.brand_id)) {
          return false;
        }
      }
      if (statusFilters.length > 0) {
        const st = p.is_active ? 'active' : 'inactive';
        if (!statusFilters.includes(st)) return false;
      }

      const brandName = (d?.brand?.name ?? '').toLowerCase();
      const modelNum = (d?.model_number ?? '').toLowerCase();
      const origin = (d?.origin_country ?? '').toLowerCase();

      for (const tok of searchTokens) {
        const tv = tok.value.toLowerCase();
        if (tok.field === 'name' && !p.name.toLowerCase().includes(tv)) return false;
        if (tok.field === 'sku' && !p.sku.toLowerCase().includes(tv)) return false;
        if (tok.field === 'barcode' && !(p.barcode ?? '').toLowerCase().includes(tv)) return false;
        if (tok.field === 'brand' && !brandName.includes(tv)) return false;
        if (tok.field === 'model' && !modelNum.includes(tv)) return false;
        if (tok.field === 'origin' && !origin.includes(tv)) return false;
        if (
          tok.field === 'all' &&
          !(
            p.name.toLowerCase().includes(tv) ||
            p.sku.toLowerCase().includes(tv) ||
            (p.barcode ?? '').toLowerCase().includes(tv) ||
            brandName.includes(tv) ||
            modelNum.includes(tv) ||
            origin.includes(tv)
          )
        ) {
          return false;
        }
      }

      if (q) {
        const matchQ =
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode ?? '').toLowerCase().includes(q) ||
          (p.category?.name ?? '').toLowerCase().includes(q) ||
          brandName.includes(q) ||
          modelNum.includes(q) ||
          origin.includes(q);
        if (!matchQ) return false;
      }
      return true;
    });

    if (sortBy === 'default') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'name_asc') {
        return a.product.name.localeCompare(b.product.name);
      }
      if (sortBy === 'stock_desc') {
        return b.onHand - a.onHand;
      }
      return Number(b.product.sale_price) - Number(a.product.sale_price);
    });
  }, [
    rows,
    search,
    typeFilters,
    categoryFilters,
    brandFilters,
    statusFilters,
    searchTokens,
    sortBy,
  ]);

  const groupedRows = useMemo(() => {
    if (groupBy === 'none') {
      return [{ key: 'all', label: '', items: filteredRows }];
    }
    const groups = new Map<string, { label: string; items: InventoryRow[] }>();
    for (const r of filteredRows) {
      let key = 'other';
      let label = 'Other';
      if (groupBy === 'type') {
        key = r.product.product_type;
        label =
          r.product.product_type.charAt(0).toUpperCase() +
          r.product.product_type.slice(1);
      } else if (groupBy === 'category') {
        key = r.product.category_id || 'uncategorized';
        label = r.product.category?.name || 'Uncategorized';
      } else if (groupBy === 'brand') {
        key = r.detail?.brand_id || 'unbranded';
        label = r.detail?.brand?.name || 'No Brand';
      } else if (groupBy === 'status') {
        key = r.product.is_active ? 'active' : 'inactive';
        label = r.product.is_active ? 'Active' : 'Inactive';
      }
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(r);
      } else {
        groups.set(key, { label, items: [r] });
      }
    }
    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      label: val.label,
      items: val.items,
    }));
  }, [filteredRows, groupBy]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const brandMap = useMemo(
    () => new Map(brands.map((b) => [b.id, b])),
    [brands]
  );

  const facets: SearchFacet[] = useMemo(() => {
    const list: SearchFacet[] = [];
    for (const tf of typeFilters) {
      list.push({
        id: `type-${tf}`,
        category: 'Type',
        label: tf.charAt(0).toUpperCase() + tf.slice(1),
        group: 'filter',
        onRemove: () => setTypeFilters((prev) => prev.filter((x) => x !== tf)),
      });
    }
    for (const cid of categoryFilters) {
      list.push({
        id: `cat-${cid}`,
        category: 'Category',
        label: categoryMap.get(cid)?.name ?? cid,
        group: 'filter',
        onRemove: () =>
          setCategoryFilters((prev) => prev.filter((x) => x !== cid)),
      });
    }
    for (const bid of brandFilters) {
      list.push({
        id: `brand-${bid}`,
        category: 'Brand',
        label: brandMap.get(bid)?.name ?? bid,
        group: 'filter',
        onRemove: () => setBrandFilters((prev) => prev.filter((x) => x !== bid)),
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
    for (const tok of searchTokens) {
      const fieldLabel =
        tok.field === 'all'
          ? 'Search'
          : tok.field.charAt(0).toUpperCase() + tok.field.slice(1);
      list.push({
        id: tok.id,
        category: fieldLabel,
        label: tok.value,
        group: 'search',
        onRemove: () =>
          setSearchTokens((prev) => prev.filter((x) => x.id !== tok.id)),
      });
    }
    if (groupBy !== 'none') {
      list.push({
        id: 'groupby',
        category: 'Group',
        label: groupBy.charAt(0).toUpperCase() + groupBy.slice(1),
        group: 'groupby',
        onRemove: () => {
          setGroupBy('none');
          setCollapsedGroups([]);
        },
      });
    }
    return list;
  }, [
    typeFilters,
    categoryFilters,
    brandFilters,
    statusFilters,
    categoryMap,
    brandMap,
    searchTokens,
    groupBy,
  ]);

  const filterSections: SearchFilterSection[] = useMemo(
    () => [
      {
        title: 'Product Type',
        options: (['storable', 'consumable', 'service'] as ProductType[]).map(
          (t) => ({
            id: t,
            label: t.charAt(0).toUpperCase() + t.slice(1),
            active: typeFilters.includes(t),
            onToggle: () =>
              setTypeFilters((prev) =>
                prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
              ),
          })
        ),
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
      ...(brands.length > 0
        ? [
            {
              title: 'Brand',
              options: brands.map((b) => ({
                id: b.id,
                label: b.name,
                active: brandFilters.includes(b.id),
                onToggle: () =>
                  setBrandFilters((prev) =>
                    prev.includes(b.id)
                      ? prev.filter((x) => x !== b.id)
                      : [...prev, b.id]
                  ),
              })),
            },
          ]
        : []),
      {
        title: 'Status',
        options: [
          {
            id: 'active',
            label: 'Active',
            active: statusFilters.includes('active'),
            onToggle: () =>
              setStatusFilters((prev) =>
                prev.includes('active')
                  ? prev.filter((x) => x !== 'active')
                  : [...prev, 'active']
              ),
          },
          {
            id: 'inactive',
            label: 'Inactive',
            active: statusFilters.includes('inactive'),
            onToggle: () =>
              setStatusFilters((prev) =>
                prev.includes('inactive')
                  ? prev.filter((x) => x !== 'inactive')
                  : [...prev, 'inactive']
              ),
          },
        ],
      },
    ],
    [typeFilters, categories, categoryFilters, brands, brandFilters, statusFilters]
  );

  const fieldSuggestions: SearchFieldSuggestion[] = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    const addToken = (
      field: 'name' | 'sku' | 'barcode' | 'brand' | 'model' | 'origin'
    ) => {
      setSearchTokens((prev) => [
        ...prev,
        { id: `${field}-${Date.now()}-${Math.random()}`, field, value: q },
      ]);
      setSearch('');
    };
    return [
      { key: 'name', label: 'Product Name', onSelect: () => addToken('name') },
      { key: 'sku', label: 'SKU', onSelect: () => addToken('sku') },
      { key: 'barcode', label: 'Barcode', onSelect: () => addToken('barcode') },
      { key: 'brand', label: 'Brand', onSelect: () => addToken('brand') },
      { key: 'model', label: 'Model Number', onSelect: () => addToken('model') },
      { key: 'origin', label: 'Origin Country', onSelect: () => addToken('origin') },
    ];
  }, [search]);

  function clearAllSearch() {
    setSearch('');
    setTypeFilters([]);
    setCategoryFilters([]);
    setBrandFilters([]);
    setStatusFilters([]);
    setSearchTokens([]);
    setGroupBy('none');
    setCollapsedGroups([]);
  }

  function toggleGroupCollapsed(key: string) {
    setCollapsedGroups((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function handleExportCsv() {
    if (filteredRows.length === 0) return;
    const headers = [
      'SKU',
      'Barcode',
      'Name',
      'Type',
      'Category',
      'Brand',
      'Model Number',
      'Origin Country',
      'Variants',
      'On Hand',
      'Reserved',
      'Sale Price',
      'Cost Price',
      'Status',
    ];
    const csvRows = filteredRows.map((r) => [
      r.product.sku,
      r.product.barcode ?? '',
      r.product.name,
      r.product.product_type,
      r.product.category?.name ?? '',
      r.detail?.brand?.name ?? '',
      r.detail?.model_number ?? '',
      r.detail?.origin_country ?? '',
      r.variantCount,
      r.onHand,
      r.reserved,
      r.product.sale_price,
      r.product.cost_price,
      r.product.is_active ? 'Active' : 'Inactive',
    ]);
    const csv = [headers, ...csvRows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'inventory-overview.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const visibleColCount = [
    'product',
    'type',
    'category',
    'detail',
    'variants',
    'stock',
    'pricing',
    'status',
  ].filter((k) => showCol(k)).length;

  function renderRow(r: InventoryRow) {
    const p = r.product;
    const d = r.detail;
    const isLowStock =
      p.product_type === 'storable' &&
      p.low_stock_threshold !== null &&
      r.onHand <= p.low_stock_threshold;

    return (
      <tr
        key={p.id}
        onClick={() => router.push(`/inventory/products/${p.id}/view`)}
        className="cursor-pointer transition hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
      >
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
              <div className="min-w-0">
                <div className="truncate font-medium text-slate-900 dark:text-[#F1F5F9]">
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
          <td className="px-4 py-3.5">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                TYPE_BADGE[p.product_type]
              }`}
            >
              {p.product_type}
            </span>
          </td>
        )}
        {showCol('category') && (
          <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            <div>{p.category?.name ?? '—'}</div>
            {p.unit && (
              <div className="text-[11px] text-slate-400">
                {p.unit.name} ({p.unit.symbol})
              </div>
            )}
          </td>
        )}
        {showCol('detail') && (
          <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="font-medium text-slate-800 dark:text-slate-200">
              {d?.brand?.name ?? '—'}
              {d?.model_number ? ` · ${d.model_number}` : ''}
            </div>
            {(d?.origin_country || d?.warranty_months) && (
              <div className="text-[11px] text-slate-400">
                {[
                  d.origin_country,
                  d.warranty_months ? `${d.warranty_months}m warranty` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </td>
        )}
        {showCol('variants') && (
          <td className="px-4 py-3.5 text-xs tabular-nums text-slate-600 dark:text-slate-300">
            {r.variantCount > 0 ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-white/[0.08] dark:text-slate-200">
                {r.variantCount} variant{r.variantCount > 1 ? 's' : ''}
              </span>
            ) : (
              '—'
            )}
          </td>
        )}
        {showCol('stock') && (
          <td className="px-4 py-3.5 text-xs">
            <div
              className={`font-semibold tabular-nums ${
                isLowStock
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-[#F1F5F9]'
              }`}
            >
              {r.onHand.toLocaleString()} {p.unit?.symbol ?? 'pcs'}
            </div>
            {r.reserved > 0 && (
              <div className="text-[11px] tabular-nums text-slate-400">
                {r.reserved.toLocaleString()} reserved
              </div>
            )}
          </td>
        )}
        {showCol('pricing') && (
          <td className="px-4 py-3.5 text-xs">
            <div className="font-semibold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
              {formatMoney(p.sale_price)}
            </div>
            <div className="text-[11px] tabular-nums text-slate-400">
              Cost {formatMoney(p.cost_price)}
            </div>
          </td>
        )}
        {showCol('status') && (
          <td className="px-4 py-3.5">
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

  function renderCard(r: InventoryRow) {
    const p = r.product;
    const d = r.detail;

    return (
      <div
        key={p.id}
        onClick={() => router.push(`/inventory/products/${p.id}/view`)}
        className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs transition hover:border-primary/40 hover:shadow-md dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-[#22D3EE]/40"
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
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-100 text-sm font-bold text-slate-400 dark:border-white/10 dark:bg-white/[0.04]">
              {p.name.slice(0, 2).toUpperCase()}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                  TYPE_BADGE[p.product_type]
                }`}
              >
                {p.product_type}
              </span>
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  p.is_active
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
                }`}
              >
                {p.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <h3 className="mt-1.5 truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {p.name}
            </h3>
            <p className="truncate font-mono text-[11px] text-slate-400">
              {p.sku}
              {d?.brand?.name ? ` · ${d.brand.name}` : ''}
              {d?.model_number ? ` (${d.model_number})` : ''}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-white/[0.06]">
          <span className="font-semibold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {r.onHand.toLocaleString()} {p.unit?.symbol ?? 'pcs'}
          </span>
          <span className="font-semibold tabular-nums text-primary dark:text-[#22D3EE]">
            {formatMoney(p.sale_price)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Modern Page Header + Mode Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Inventory
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Access inventory modules or browse the unified view-only product &amp; stock catalog.
          </p>
        </div>

        <div className="inline-flex h-10 items-center rounded-xl border border-slate-200/90 bg-white p-1 shadow-2xs dark:border-white/[0.1] dark:bg-[#111C35]">
          <button
            type="button"
            onClick={() => setActiveTab('modules')}
            className={`inline-flex h-8 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition ${
              activeTab === 'modules'
                ? 'bg-primary text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
            }`}
          >
            <span>Modules</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                activeTab === 'modules'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
              }`}
            >
              {modules.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`inline-flex h-8 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition ${
              activeTab === 'catalog'
                ? 'bg-primary text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
            }`}
          >
            <span>Catalog (View Only)</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                activeTab === 'catalog'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
              }`}
            >
              {products.length}
            </span>
          </button>
        </div>
      </div>

      {/* Live KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Products
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {loading ? '—' : stats.totalProducts}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total On Hand
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {loading ? '—' : stats.totalOnHand.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Low Stock Alerts
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {loading ? '—' : stats.lowStock}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            With Product Details
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-primary dark:text-[#22D3EE]">
            {loading ? '—' : stats.withDetails}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {activeTab === 'modules' ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => {
            const cardBody = (
              <>
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ring-1 transition-transform duration-200 group-hover:scale-105 ${mod.accent}`}
                    >
                      <NavIcon name={mod.icon} className="h-5 w-5" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      {mod.badge && (
                        <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-700 dark:border-[#22D3EE]/30 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                          {mod.badge}
                        </span>
                      )}
                      {mod.count && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                          {mod.count}
                        </span>
                      )}
                    </div>
                  </div>
                  <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {mod.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {mod.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-semibold text-primary dark:border-white/[0.06] dark:text-[#22D3EE]">
                  <span>{mod.onClick ? 'View Catalog' : `Open ${mod.title}`}</span>
                  <span className="transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </div>
              </>
            );

            const cardClass =
              'group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 text-left shadow-2xs transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-[#22D3EE]/40';

            if (mod.onClick) {
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={mod.onClick}
                  className={cardClass}
                >
                  {cardBody}
                </button>
              );
            }

            return (
              <Link key={mod.id} href={mod.href!} className={cardClass}>
                {cardBody}
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Odoo-style View-Only Toolbar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
            <div className="w-full min-w-[260px] flex-1 lg:max-w-2xl">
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
                    id: 'brand',
                    label: 'Brand',
                    active: groupBy === 'brand',
                    onToggle: () => {
                      setGroupBy((g) => (g === 'brand' ? 'none' : 'brand'));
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
                placeholder="Search by product, SKU, barcode, brand, model, or origin..."
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredRows.length === 0}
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
                  onClick={() => setSortOpen((o) => !o)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:bg-white/[0.06]"
                >
                  <svg className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path d="m3 16 4 4 4-4" />
                    <path d="M7 20V4" />
                    <path d="m21 8-4-4-4 4" />
                    <path d="M17 4v16" />
                  </svg>
                  <span>Sort: {SORT_LABELS[sortBy]}</span>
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
                  aria-label="List view"
                  onClick={() => setViewMode('list')}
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
                  aria-label="Kanban view"
                  onClick={() => setViewMode('kanban')}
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

          {loading ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
              Loading inventory...
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-400 dark:border-cyan-500/15 dark:bg-[#111C35]">
              No inventory items found.
            </div>
          ) : viewMode === 'list' ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
              <div className="overflow-x-auto rounded-2xl">
                <table className="w-full min-w-[920px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
                      {showCol('product') && <th className="px-5 py-3.5">Product</th>}
                      {showCol('type') && <th className="px-4 py-3.5">Type</th>}
                      {showCol('category') && <th className="px-4 py-3.5">Category</th>}
                      {showCol('detail') && <th className="px-4 py-3.5">Product Detail</th>}
                      {showCol('variants') && <th className="px-4 py-3.5">Variants</th>}
                      {showCol('stock') && <th className="px-4 py-3.5">Stock</th>}
                      {showCol('pricing') && <th className="px-4 py-3.5">Pricing</th>}
                      {showCol('status') && (
                        <th className="px-4 py-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span>Status</span>
                            <ColumnVisibilityMenu
                              columns={[
                                { key: 'product', label: 'Product' },
                                { key: 'type', label: 'Type' },
                                { key: 'category', label: 'Category' },
                                { key: 'detail', label: 'Product Detail' },
                                { key: 'variants', label: 'Variants' },
                                { key: 'stock', label: 'Stock' },
                                { key: 'pricing', label: 'Pricing' },
                                { key: 'status', label: 'Status' },
                              ]}
                              visibleKeys={visibleCols}
                              onChange={setVisibleCols}
                            />
                          </div>
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {groupBy === 'none'
                      ? filteredRows.map((r) => renderRow(r))
                      : groupedRows.map((group) => {
                          const isCollapsed = collapsedGroups.includes(group.key);
                          return (
                            <Fragment key={group.key}>
                              <tr
                                onClick={() => toggleGroupCollapsed(group.key)}
                                className="cursor-pointer bg-slate-50/90 hover:bg-slate-100/80 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
                              >
                                <td
                                  colSpan={visibleColCount}
                                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-slate-400">
                                      {isCollapsed ? '▶' : '▼'}
                                    </span>
                                    <span>{group.label}</span>
                                    <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                      {group.items.length}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                              {!isCollapsed &&
                                group.items.map((r) => renderRow(r))}
                            </Fragment>
                          );
                        })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {groupedRows.map((group) => (
                <div key={group.key} className="space-y-3">
                  {groupBy !== 'none' && (
                    <div className="flex items-center gap-2">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {group.label}
                      </h2>
                      <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                        {group.items.length}
                      </span>
                    </div>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {group.items.map((r) => renderCard(r))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

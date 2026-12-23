'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ProductTagSection } from '@/components/inventory/ProductTagSection';
import {
  productApi,
  productDetailApi,
  productVariantApi,
  stockApi,
  type ProductDetailResponse,
  type ProductResponse,
  type ProductType,
  type ProductVariantResponse,
  type StockResponse,
} from '@/services/inventory';
import { warehouseApi, type WarehouseResponse } from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const TYPE_LABEL: Record<ProductType, string> = {
  storable: 'Storable Product',
  consumable: 'Consumable',
  service: 'Service',
};

const CODE39_MINI: Record<string, string> = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw',
  C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn', F: 'nnwnwwnnn',
  G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww',
  O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn',
  S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw',
  W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn',
};

function buildMiniBarcodeRects(value: string) {
  const safe = `*${value.toUpperCase().replace(/[^0-9A-Z.\- ]/g, '-')}*`;
  const rects: { x: number; w: number }[] = [];
  let x = 0;
  for (let i = 0; i < safe.length; i += 1) {
    const pattern = CODE39_MINI[safe[i]] ?? CODE39_MINI['-'];
    for (let j = 0; j < pattern.length; j += 1) {
      const w = pattern[j] === 'w' ? 4 : 1.5;
      if (j % 2 === 0) rects.push({ x, w });
      x += w;
    }
    x += 2;
  }
  return { rects, width: Math.max(x, 100) };
}

function formatMoney(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '$0.00';
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function ProductDetailView({ productId }: { productId: string }) {
  const [product, setProduct] = useState<ProductResponse | null>(null);
  const [detail, setDetail] = useState<ProductDetailResponse | null>(null);
  const [variants, setVariants] = useState<ProductVariantResponse[]>([]);
  const [stocks, setStocks] = useState<StockResponse[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      productApi.getById(productId),
      productDetailApi
        .getByProduct(productId)
        .catch((err) => {
          if (err instanceof ApiError && err.status === 404) return { data: null };
          return { data: null };
        }),
      productVariantApi
        .list({ product_id: productId, limit: 200 })
        .catch(() => ({ data: [] })),
      stockApi
        .list({ product_id: productId, limit: 200 })
        .catch(() => ({ data: [] })),
      warehouseApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ])
      .then(([prodRes, detailRes, varRes, stockRes, whRes]) => {
        if (!active) return;
        setProduct(prodRes.data ?? null);
        setDetail(detailRes.data ?? null);
        setVariants(varRes.data ?? []);
        setStocks(stockRes.data ?? []);
        setWarehouses(whRes.data ?? []);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load product.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [productId]);

  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses]
  );

  const totalOnHand = useMemo(
    () => stocks.reduce((sum, s) => sum + Number(s.quantity_on_hand ?? 0), 0),
    [stocks]
  );

  const totalReserved = useMemo(
    () => stocks.reduce((sum, s) => sum + Number(s.quantity_reserved ?? 0), 0),
    [stocks]
  );

  const totalAvailable = Math.max(0, totalOnHand - totalReserved);

  const miniBarcode = useMemo(() => {
    const code = product?.barcode || product?.sku || '';
    return code ? buildMiniBarcodeRects(code) : null;
  }, [product?.barcode, product?.sku]);

  function copyCode(label: string, val: string) {
    navigator.clipboard?.writeText(val).then(() => {
      toast.success(`${label} copied`, val);
    });
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="h-9 w-64 animate-pulse rounded-xl bg-slate-200/70 dark:bg-white/[0.06]" />
        <div className="h-[520px] animate-pulse rounded-2xl bg-slate-200/70 dark:bg-white/[0.06]" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error ?? 'Product not found.'}
        </div>
        <Link
          href="/inventory"
          className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
        >
          ← Back to Inventory
        </Link>
      </div>
    );
  }

  const cost = Number(product.cost_price ?? 0);
  const sale = Number(product.sale_price ?? 0);
  const profit = sale - cost;
  const marginPct = sale > 0 ? ((profit / sale) * 100).toFixed(1) : '0.0';
  const barcodeValue = product.barcode || product.sku;

  const dimensions = [
    detail?.length_cm ? `${detail.length_cm}L` : null,
    detail?.width_cm ? `${detail.width_cm}W` : null,
    detail?.height_cm ? `${detail.height_cm}H` : null,
  ].filter(Boolean);

  const trackingPolicies = [
    product.track_batch ? 'Batch / Lot' : null,
    product.track_expiry ? 'Expiry Date' : null,
    product.track_serial ? 'Serial Number' : null,
  ].filter(Boolean);

  const specEntries = Object.entries(detail?.specifications ?? {});

  const coreRows: { label: string; value: string; mono?: boolean; highlight?: 'emerald' | 'rose' | 'primary' }[] = [
    {
      label: 'Description',
      value: product.description || 'No description provided.',
    },
    {
      label: 'Category',
      value: product.category?.name ?? 'Uncategorized',
    },
    {
      label: 'Type',
      value: TYPE_LABEL[product.product_type] ?? product.product_type,
    },
    {
      label: 'Unit',
      value: product.unit
        ? `${product.unit.name} (${product.unit.symbol})`
        : '—',
    },
    {
      label: 'Sales Price',
      value: formatMoney(product.sale_price),
      mono: true,
      highlight: 'primary',
    },
    {
      label: 'Cost per item',
      value: formatMoney(product.cost_price),
      mono: true,
    },
    {
      label: 'Profit / Margin',
      value: `${formatMoney(profit)} (${marginPct}%)`,
      mono: true,
      highlight: profit >= 0 ? 'emerald' : 'rose',
    },
    {
      label: 'Available Stock',
      value: `${totalAvailable.toLocaleString()} ${product.unit?.symbol ?? 'pcs'} (${totalOnHand.toLocaleString()} on hand · ${totalReserved.toLocaleString()} reserved)`,
      highlight: totalAvailable > 0 ? 'emerald' : undefined,
    },
    {
      label: 'Tracking Policies',
      value:
        trackingPolicies.length > 0
          ? trackingPolicies.join(', ')
          : 'Standard (no lot/serial)',
    },
    {
      label: 'Low Stock Alert',
      value:
        product.low_stock_threshold !== null
          ? `≤ ${product.low_stock_threshold} ${product.unit?.symbol ?? 'pcs'}`
          : '—',
    },
  ];

  const detailRows: { label: string; value: string; mono?: boolean }[] = [
    {
      label: 'Brand',
      value: detail?.brand?.name ?? '—',
    },
    {
      label: 'Model Number',
      value: detail?.model_number ?? '—',
      mono: true,
    },
    {
      label: 'Manufacturer',
      value: detail?.manufacturer ?? '—',
    },
    {
      label: 'Origin Country',
      value: detail?.origin_country ?? '—',
    },
    {
      label: 'Warranty',
      value:
        detail?.warranty_months !== null &&
        detail?.warranty_months !== undefined
          ? `${detail.warranty_months} months`
          : '—',
    },
    {
      label: 'Weight & Dimensions',
      value:
        [
          detail?.weight_kg !== null && detail?.weight_kg !== undefined
            ? `${detail.weight_kg} kg`
            : null,
          dimensions.length > 0 ? `${dimensions.join(' × ')} cm` : null,
        ]
          .filter(Boolean)
          .join(' · ') || '—',
    },
    ...specEntries.map(([k, v]) => ({
      label: k,
      value: String(v),
    })),
    {
      label: 'Last Updated',
      value: formatDateTime(product.updated_at),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link
            href="/inventory"
            className="font-medium transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Inventory
          </Link>
          <span>&gt;</span>
          <Link
            href="/inventory/products"
            className="font-medium transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Products
          </Link>
          <span>&gt;</span>
          <span className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Product details
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/inventory"
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#111C35] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
          >
            ← Back
          </Link>
          <Link
            href={`/inventory/products/${product.id}`}
            className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            Edit Product
          </Link>
        </div>
      </div>

      {/* Main Product Details Container */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Header: Title + Status + Price on Left, Barcode Box on Right */}
        <div className="flex flex-col gap-4 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-primary/[0.03] p-6 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08] dark:from-[#0D162B] dark:via-[#111C35] dark:to-[#22D3EE]/[0.04]">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
                {product.name}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  product.is_active
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    product.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
                {product.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => copyCode('SKU', product.sku)}
                title="Click to copy SKU"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-600 transition hover:border-primary/40 hover:text-primary dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-300 dark:hover:text-[#22D3EE]"
              >
                <span>#{product.sku}</span>
              </button>

              <span className="text-slate-300 dark:text-white/15">•</span>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 dark:text-slate-400">
                  Sale Price
                </span>
                <span className="text-sm font-bold tabular-nums text-primary dark:text-[#22D3EE]">
                  {formatMoney(product.sale_price)}
                </span>
              </div>

              <span className="text-slate-300 dark:text-white/15">•</span>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 dark:text-slate-400">
                  Available
                </span>
                <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {totalAvailable.toLocaleString()} {product.unit?.symbol ?? 'pcs'}
                </span>
              </div>
            </div>
          </div>

          {miniBarcode && (
            <button
              type="button"
              onClick={() => copyCode('Barcode', barcodeValue)}
              title="Click to copy code"
              className="group flex shrink-0 flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-2xs transition hover:border-primary/50 hover:shadow-sm dark:border-white/[0.12]"
            >
              <svg
                viewBox={`0 0 ${miniBarcode.width} 38`}
                className="h-9 w-36"
                shapeRendering="crispEdges"
                aria-label={`Barcode ${barcodeValue}`}
              >
                {miniBarcode.rects.map((r, i) => (
                  <rect
                    key={i}
                    x={r.x}
                    y={0}
                    width={r.w}
                    height={38}
                    fill="#111827"
                  />
                ))}
              </svg>
              <span className="mt-1 font-mono text-[10px] font-semibold tracking-wider text-slate-600 group-hover:text-primary">
                {barcodeValue}
              </span>
            </button>
          )}
        </div>

        {/* 4 Highlight KPI Strip */}
        <div className="grid gap-3 border-b border-slate-100 bg-slate-50/40 px-6 py-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-white/[0.08] dark:bg-[#080F1F]/30">
          <div className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-white px-4 py-3 shadow-2xs dark:border-[#22D3EE]/25 dark:bg-[#111C35]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Sale Price
              </p>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                {formatMoney(product.sale_price)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs dark:border-white/[0.08] dark:bg-[#111C35]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="m22 7-8.5 8.5-5-5L2 17" />
                <path d="M16 7h6v6" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Profit / Margin
              </p>
              <p className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatMoney(profit)}{' '}
                <span className="text-xs font-semibold">({marginPct}%)</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs dark:border-white/[0.08] dark:bg-[#111C35]">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                totalAvailable > 0
                  ? 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400'
                  : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
              }`}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="m7.5 4.27 9 5.15" />
                <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                <path d="m3.3 7 8.7 5 8.7-5" />
                <path d="M12 22V12" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Available Stock
              </p>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                {totalAvailable.toLocaleString()}{' '}
                <span className="text-xs font-medium text-slate-500">
                  {product.unit?.symbol ?? 'pcs'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs dark:border-white/[0.08] dark:bg-[#111C35]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="m12 2 10 5-10 5L2 7Z" />
                <path d="m2 12 10 5 10-5" />
                <path d="m2 17 10 5 10-5" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Variants &amp; Type
              </p>
              <p className="truncate text-sm font-bold text-slate-900 dark:text-[#F1F5F9]">
                {variants.length} variant{variants.length === 1 ? '' : 's'} ·{' '}
                <span className="capitalize">{product.product_type}</span>
              </p>
            </div>
          </div>
        </div>

        {/* 2-Column Split Body */}
        <div className="grid gap-6 p-6 lg:grid-cols-12">
          {/* Left 7 cols: Grouped Bordered Key-Value Tables + Detail Notes */}
          <div className="space-y-6 lg:col-span-7">
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Pricing &amp; Inventory
              </h2>
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/[0.08]">
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
                    {coreRows.map((row) => (
                      <tr key={row.label} className="transition hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                        <th className="w-2/5 bg-slate-50/70 px-4 py-3 align-top font-medium text-slate-500 dark:bg-white/[0.02] dark:text-slate-400">
                          {row.label}
                        </th>
                        <td
                          className={`px-4 py-3 ${
                            row.mono ? 'font-mono font-semibold' : 'font-medium'
                          } ${
                            row.highlight === 'primary'
                              ? 'text-primary dark:text-[#22D3EE]'
                              : row.highlight === 'emerald'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : row.highlight === 'rose'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-900 dark:text-[#F1F5F9]'
                          }`}
                        >
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Product Detail &amp; Specifications
              </h2>
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/[0.08]">
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
                    {detailRows.map((row) => (
                      <tr key={row.label} className="transition hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                        <th className="w-2/5 bg-slate-50/70 px-4 py-3 align-top font-medium text-slate-500 dark:bg-white/[0.02] dark:text-slate-400">
                          {row.label}
                        </th>
                        <td
                          className={`px-4 py-3 text-slate-900 dark:text-[#F1F5F9] ${
                            row.mono ? 'font-mono font-medium' : 'font-medium'
                          }`}
                        >
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {detail?.notes && (
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-white/[0.08] dark:bg-[#080F1F]/50">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Detail Notes
                </p>
                <div
                  className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 [&_div]:my-1 [&_li]:my-0.5 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5"
                  dangerouslySetInnerHTML={{ __html: detail.notes }}
                />
              </div>
            )}
          </div>

          {/* Right 5 cols: Image Card + Stock by Warehouse + Variants */}
          <div className="space-y-6 lg:col-span-5">
            {/* Product Image Box */}
            <div className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-white/[0.08] dark:bg-[#080F1F]/60">
              <div className="relative overflow-hidden bg-slate-100/70 dark:bg-[#080F1F]">
                {product.category?.name && (
                  <span className="absolute left-3 top-3 z-10 rounded-full border border-white/60 bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 shadow-xs backdrop-blur-xs dark:border-white/10 dark:bg-[#111C35]/85 dark:text-slate-200">
                    {product.category.name}
                  </span>
                )}
                {product.image_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="h-80 w-full object-cover transition duration-300 group-hover:scale-105 sm:h-[360px]"
                  />
                ) : (
                  <div className="flex h-80 w-full items-center justify-center text-5xl font-bold text-slate-300 sm:h-[360px] dark:text-slate-600">
                    {product.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="border-t border-slate-100 px-5 py-3.5 text-center dark:border-white/[0.06]">
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {product.name}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {[detail?.brand?.name, detail?.model_number]
                    .filter(Boolean)
                    .join(' · ') || product.category?.name || product.sku}
                </p>
              </div>
            </div>

            {/* Warehouse Stock Table */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Stock by Warehouse
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-600 dark:bg-white/10 dark:text-slate-300">
                  {stocks.length}
                </span>
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/[0.08]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold text-slate-500 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-400">
                      <th className="px-4 py-2.5">Warehouse</th>
                      <th className="px-4 py-2.5 text-right">On Hand</th>
                      <th className="px-4 py-2.5 text-right">Available</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
                    {stocks.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-4 py-5 text-center text-slate-400"
                        >
                          No stock records yet.
                        </td>
                      </tr>
                    ) : (
                      stocks.map((s) => {
                        const onHand = Number(s.quantity_on_hand ?? 0);
                        const avail = Math.max(
                          0,
                          onHand - Number(s.quantity_reserved ?? 0)
                        );
                        return (
                          <tr key={s.id} className="transition hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                            <td className="px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                              <div>
                                {warehouseMap.get(s.warehouse_id)?.name ??
                                  s.warehouse_id.slice(0, 8)}
                              </div>
                              {(s.variant?.name || s.batch_number || s.expiry_date) && (
                                <div className="text-[10px] text-slate-400">
                                  {[
                                    s.variant?.name,
                                    s.batch_number ? `Lot ${s.batch_number}` : null,
                                    s.expiry_date ? `Exp ${s.expiry_date}` : null,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                              {onHand}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                              {avail}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Variants Table */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Product Variants
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-600 dark:bg-white/10 dark:text-slate-300">
                  {variants.length}
                </span>
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/[0.08]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold text-slate-500 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-400">
                      <th className="px-4 py-2.5">Variant</th>
                      <th className="px-4 py-2.5">Attributes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
                    {variants.length === 0 ? (
                      <tr>
                        <td
                          colSpan={2}
                          className="px-4 py-5 text-center text-slate-400"
                        >
                          No variants configured.
                        </td>
                      </tr>
                    ) : (
                      variants.map((v) => {
                        const entries = Object.entries(v.attributes ?? {});
                        return (
                          <tr key={v.id} className="transition hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                            <td className="px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                              {v.name}
                            </td>
                            <td className="px-4 py-2.5">
                              {entries.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {entries.map(([k, val]) => (
                                    <span
                                      key={k}
                                      className="rounded-md border border-slate-200/80 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600 dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-slate-300"
                                    >
                                      {k}: {val}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Printable Product Tag */}
      {barcodeValue && (
        <ProductTagSection
          code={barcodeValue}
          productName={product.name}
          productId={product.id}
        />
      )}
    </div>
  );
}

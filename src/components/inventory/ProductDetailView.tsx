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
import { ApiError } from '@/types/api.types';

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

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200/80 bg-white py-20 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
        Loading product details...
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
          href="/inventory/products"
          className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
        >
          ← Back to Products
        </Link>
      </div>
    );
  }

  const cost = Number(product.cost_price ?? 0);
  const sale = Number(product.sale_price ?? 0);
  const marginPct =
    sale > 0 ? (((sale - cost) / sale) * 100).toFixed(1) : '0.0';
  const isLowStock =
    product.product_type === 'storable' &&
    product.low_stock_threshold !== null &&
    totalOnHand <= product.low_stock_threshold;

  const specEntries = Object.entries(detail?.specifications ?? {});
  const dimensions = [
    detail?.length_cm ? `${detail.length_cm}L` : null,
    detail?.width_cm ? `${detail.width_cm}W` : null,
    detail?.height_cm ? `${detail.height_cm}H` : null,
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link
            href="/inventory"
            className="font-medium transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Inventory
          </Link>
          <span>/</span>
          <Link
            href="/inventory/products"
            className="font-medium transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Products
          </Link>
          <span>/</span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-white/[0.08] dark:text-slate-200">
            {product.sku}
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.1] dark:bg-[#111C35] dark:text-slate-300">
            View Only
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/inventory"
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
          >
            ← Back
          </Link>
          <Link
            href={`/inventory/products/${product.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            Edit Product
          </Link>
        </div>
      </div>

      {/* Hero Product Showcase */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-col gap-6 lg:flex-row">
          {/* Product Image Showcase */}
          <div className="flex shrink-0 flex-col items-center gap-3 lg:w-56">
            {product.image_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={product.image_url}
                alt={product.name}
                className="h-52 w-full rounded-2xl border border-slate-200/80 bg-slate-50 object-cover shadow-2xs lg:w-56 dark:border-white/10 dark:bg-[#080F1F]"
              />
            ) : (
              <div className="flex h-52 w-full items-center justify-center rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-100 to-slate-50 text-4xl font-bold tracking-tight text-slate-300 lg:w-56 dark:border-white/10 dark:from-white/[0.06] dark:to-white/[0.02] dark:text-slate-600">
                {product.name.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-[11px] dark:border-white/[0.06] dark:bg-[#080F1F]/60">
              <span className="text-slate-400">SKU</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                {product.sku}
              </span>
            </div>
            {product.barcode && (
              <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-[11px] dark:border-white/[0.06] dark:bg-[#080F1F]/60">
                <span className="text-slate-400">Barcode</span>
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                  {product.barcode}
                </span>
              </div>
            )}
          </div>

          {/* Right: Identity + Highlight Metrics */}
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                    TYPE_BADGE[product.product_type]
                  }`}
                >
                  {product.product_type}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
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
                {detail?.brand?.name && (
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-slate-200">
                    {detail.brand.name}
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
                {product.name}
              </h1>

              {product.description ? (
                <p className="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {product.description}
                </p>
              ) : (
                <p className="text-xs italic text-slate-400">
                  No product summary provided.
                </p>
              )}
            </div>

            {/* 4 Highlight Metric Cards */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3.5 dark:border-[#22D3EE]/25 dark:bg-[#22D3EE]/10">
                <p className="text-[11px] font-medium uppercase tracking-wider text-primary dark:text-[#22D3EE]">
                  Sale Price
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                  {formatMoney(product.sale_price)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Per {product.unit?.symbol ?? 'unit'}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/[0.08] dark:bg-[#080F1F]/60">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Cost &amp; Margin
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                  {formatMoney(product.cost_price)}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {marginPct}% gross margin
                </p>
              </div>

              <div
                className={`rounded-2xl border p-3.5 ${
                  isLowStock
                    ? 'border-rose-200 bg-rose-50/70 dark:border-rose-500/30 dark:bg-rose-500/10'
                    : 'border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-500/25 dark:bg-emerald-500/10'
                }`}
              >
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Available Stock
                </p>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    isLowStock
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {totalAvailable.toLocaleString()} {product.unit?.symbol ?? 'pcs'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {totalOnHand.toLocaleString()} on hand · {totalReserved.toLocaleString()} reserved
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/[0.08] dark:bg-[#080F1F]/60">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Category
                </p>
                <p className="mt-1 truncate text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {product.category?.name ?? 'Uncategorized'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {product.unit
                    ? `${product.unit.name} (${product.unit.symbol})`
                    : 'No unit assigned'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Product Detail, Variants, Stock */}
        <div className="space-y-6 lg:col-span-2">
          {/* Product Detail & Specifications */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <div className="border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Product Detail &amp; Specifications
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Manufacturer metadata, origin, dimensions, warranty, and technical specifications.
              </p>
            </div>

            {!detail ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400 dark:border-white/10">
                No product details recorded yet. Click &quot;Edit Product&quot; to add specifications.
              </div>
            ) : (
              <div className="mt-5 space-y-6">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-[#080F1F]/50">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Brand
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {detail.brand?.name ?? '—'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-[#080F1F]/50">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Model Number
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {detail.model_number ?? '—'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-[#080F1F]/50">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Manufacturer
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {detail.manufacturer ?? '—'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-[#080F1F]/50">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Origin Country
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {detail.origin_country ?? '—'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-[#080F1F]/50">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Warranty
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {detail.warranty_months !== null &&
                      detail.warranty_months !== undefined
                        ? `${detail.warranty_months} months`
                        : '—'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-[#080F1F]/50">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Weight &amp; Dimensions
                    </p>
                    <p className="mt-1 text-sm font-semibold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                      {detail.weight_kg !== null && detail.weight_kg !== undefined
                        ? `${detail.weight_kg} kg`
                        : '—'}
                      {dimensions.length > 0
                        ? ` · ${dimensions.join(' × ')} cm`
                        : ''}
                    </p>
                  </div>
                </div>

                {specEntries.length > 0 && (
                  <div className="space-y-2.5 border-t border-slate-100 pt-5 dark:border-white/[0.08]">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Technical Specifications
                    </p>
                    <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/[0.08]">
                      <table className="w-full text-left text-xs">
                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                          {specEntries.map(([k, v]) => (
                            <tr
                              key={k}
                              className="bg-white dark:bg-transparent"
                            >
                              <th className="w-2/5 bg-slate-50/80 px-4 py-2.5 font-medium text-slate-600 dark:bg-white/[0.03] dark:text-slate-400">
                                {k}
                              </th>
                              <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-[#F1F5F9]">
                                {String(v)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {detail.notes && (
                  <div className="space-y-2 border-t border-slate-100 pt-5 dark:border-white/[0.08]">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Detail Notes
                    </p>
                    <div
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-700 dark:border-white/[0.06] dark:bg-[#080F1F]/50 dark:text-slate-300 [&_div]:my-1 [&_li]:my-0.5 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5"
                      dangerouslySetInnerHTML={{ __html: detail.notes }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Product Variants */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Product Variants
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Configured attribute variations for this product.
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-white/[0.08] dark:text-slate-200">
                {variants.length}
              </span>
            </div>

            {variants.length === 0 ? (
              <p className="mt-4 text-xs text-slate-400">
                No variants configured for this product.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
                      <th className="py-2.5 pr-4">Variant</th>
                      <th className="py-2.5 pr-4">Attributes</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {variants.map((v) => (
                      <tr key={v.id}>
                        <td className="py-3 pr-4 font-medium text-slate-900 dark:text-[#F1F5F9]">
                          {v.name}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex flex-wrap gap-1.5">
                            {Object.entries(v.attributes ?? {}).map(
                              ([ak, av]) => (
                                <span
                                  key={ak}
                                  className="rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700 dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-slate-300"
                                >
                                  <span className="text-slate-400">{ak}:</span>{' '}
                                  {av}
                                </span>
                              )
                            )}
                          </div>
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              v.is_active
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
                            }`}
                          >
                            {v.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Stock Levels */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Stock Levels by Warehouse
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Live on-hand, reserved, and available stock quantities.
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-white/[0.08] dark:text-slate-200">
                {stocks.length} record{stocks.length === 1 ? '' : 's'}
              </span>
            </div>

            {stocks.length === 0 ? (
              <p className="mt-4 text-xs text-slate-400">
                No stock records found for this product.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
                      <th className="py-2.5 pr-4">Warehouse</th>
                      <th className="py-2.5 pr-4">Variant</th>
                      <th className="py-2.5 pr-4 text-right">On Hand</th>
                      <th className="py-2.5 pr-4 text-right">Reserved</th>
                      <th className="py-2.5 pr-4 text-right">Available</th>
                      <th className="py-2.5 pr-4">Batch / Serial</th>
                      <th className="py-2.5">Expiry</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {stocks.map((s) => {
                      const onHand = Number(s.quantity_on_hand ?? 0);
                      const reserved = Number(s.quantity_reserved ?? 0);
                      const available = Math.max(0, onHand - reserved);
                      return (
                        <tr key={s.id}>
                          <td className="py-3 pr-4 font-medium text-slate-900 dark:text-[#F1F5F9]">
                            {warehouseMap.get(s.warehouse_id)?.name ??
                              s.warehouse_id.slice(0, 8)}
                          </td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                            {s.variant?.name ?? 'Default'}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                            {onHand}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {reserved}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                            {available}
                          </td>
                          <td className="py-3 pr-4 font-mono text-slate-600 dark:text-slate-300">
                            {s.batch_number || s.serial_number || '—'}
                          </td>
                          <td className="py-3 font-mono text-slate-500 dark:text-slate-400">
                            {s.expiry_date ?? '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Inventory Policies & Audit */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Tracking &amp; Policies
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Traceability and replenishment thresholds.
            </p>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/[0.06] dark:bg-[#080F1F]/50">
                <span className="text-slate-600 dark:text-slate-300">
                  Batch / Lot Tracking
                </span>
                <span
                  className={`font-semibold ${
                    product.track_batch
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  }`}
                >
                  {product.track_batch ? 'Enabled' : 'Off'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/[0.06] dark:bg-[#080F1F]/50">
                <span className="text-slate-600 dark:text-slate-300">
                  Expiry Tracking
                </span>
                <span
                  className={`font-semibold ${
                    product.track_expiry
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  }`}
                >
                  {product.track_expiry ? 'Enabled' : 'Off'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/[0.06] dark:bg-[#080F1F]/50">
                <span className="text-slate-600 dark:text-slate-300">
                  Serial Number Tracking
                </span>
                <span
                  className={`font-semibold ${
                    product.track_serial
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  }`}
                >
                  {product.track_serial ? 'Enabled' : 'Off'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/[0.06] dark:bg-[#080F1F]/50">
                <span className="text-slate-600 dark:text-slate-300">
                  Low Stock Threshold
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {product.low_stock_threshold ?? '—'}
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs dark:border-white/[0.08]">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Created</span>
                <span className="tabular-nums text-slate-700 dark:text-slate-200">
                  {formatDateTime(product.created_at)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Last Updated</span>
                <span className="tabular-nums text-slate-700 dark:text-slate-200">
                  {formatDateTime(product.updated_at)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Printable Product Tag */}
      {(product.barcode || product.sku) && (
        <ProductTagSection
          code={product.barcode || product.sku}
          productName={product.name}
          productId={product.id}
        />
      )}
    </div>
  );
}

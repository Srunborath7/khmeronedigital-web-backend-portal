'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/Select';
import {
  productApi,
  productVariantApi,
  stockApi,
  type ProductResponse,
  type ProductVariantResponse,
  type StockCreateRequest,
  type StockUpdateRequest,
} from '@/services/inventory';
import {
  branchApi,
  warehouseApi,
  type BranchResponse,
  type WarehouseResponse,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

interface StockFormProps {
  stockId?: string;
}

export function StockForm({ stockId }: StockFormProps) {
  const router = useRouter();
  const isEdit = Boolean(stockId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [variants, setVariants] = useState<ProductVariantResponse[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseResponse[]>([]);
  const [branches, setBranches] = useState<BranchResponse[]>([]);

  const [productId, setProductId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [quantityOnHand, setQuantityOnHand] = useState('0');
  const [quantityReserved, setQuantityReserved] = useState('0');
  const [batchNumber, setBatchNumber] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [manufactureDate, setManufactureDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      productApi.list({ limit: 200, is_active: true }).catch(() => ({ data: [] })),
      warehouseApi.list({ limit: 200, is_active: true }).catch(() => ({ data: [] })),
      branchApi.list({ limit: 100, is_active: true }).catch(() => ({ data: [] })),
      stockId ? stockApi.getById(stockId) : Promise.resolve(null),
    ])
      .then(([prodRes, whRes, branchRes, stockRes]) => {
        if (!active) return;
        setProducts(prodRes.data ?? []);
        setWarehouses(whRes.data ?? []);
        setBranches(branchRes.data ?? []);

        if (stockRes?.data) {
          const s = stockRes.data;
          setProductId(s.product_id);
          setVariantId(s.variant_id ?? '');
          setWarehouseId(s.warehouse_id);
          setBranchId(s.branch_id ?? '');
          setQuantityOnHand(String(s.quantity_on_hand ?? '0'));
          setQuantityReserved(String(s.quantity_reserved ?? '0'));
          setBatchNumber(s.batch_number ?? '');
          setSerialNumber(s.serial_number ?? '');
          setManufactureDate(s.manufacture_date ?? '');
          setExpiryDate(s.expiry_date ?? '');
          setIsActive(s.is_active);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof ApiError ? err.message : 'Unable to load stock record.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [stockId]);

  useEffect(() => {
    if (!productId) {
      setVariants([]);
      return;
    }
    let active = true;
    productVariantApi
      .list({ product_id: productId, limit: 200, is_active: true })
      .then((res) => {
        if (active) setVariants(res.data ?? []);
      })
      .catch(() => {
        if (active) setVariants([]);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  function handleProductChange(nextProductId: string) {
    setProductId(nextProductId);
    setVariantId('');
  }

  function handleWarehouseChange(nextWarehouseId: string) {
    setWarehouseId(nextWarehouseId);
    const wh = warehouses.find((w) => w.id === nextWarehouseId);
    if (wh?.branch_id) {
      setBranchId(wh.branch_id);
    }
  }

  const availableQty = useMemo(() => {
    const onHand = Number(quantityOnHand || 0);
    const reserved = Number(quantityReserved || 0);
    const diff = onHand - reserved;
    return Number.isFinite(diff) && diff > 0 ? diff : 0;
  }, [quantityOnHand, quantityReserved]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!productId) {
      toast.error('Product required', 'Please select a product.');
      return;
    }
    if (!warehouseId) {
      toast.error('Warehouse required', 'Please select a warehouse.');
      return;
    }

    const onHand = Number(quantityOnHand || 0);
    const reserved = Number(quantityReserved || 0);
    if (reserved > onHand) {
      toast.error(
        'Invalid quantities',
        'Reserved quantity cannot exceed quantity on hand.',
      );
      return;
    }
    if (manufactureDate && expiryDate && expiryDate < manufactureDate) {
      toast.error(
        'Invalid dates',
        'Expiry date cannot be earlier than manufacture date.',
      );
      return;
    }

    setSaving(true);
    try {
      if (stockId) {
        const payload: StockUpdateRequest = {
          variant_id: variantId || null,
          warehouse_id: warehouseId,
          branch_id: branchId || null,
          quantity_on_hand: onHand,
          quantity_reserved: reserved,
          batch_number: batchNumber.trim() || null,
          serial_number: serialNumber.trim() || null,
          manufacture_date: manufactureDate || null,
          expiry_date: expiryDate || null,
          is_active: isActive,
        };
        await stockApi.update(stockId, payload);
        toast.success('Stock updated', 'Stock record saved.');
      } else {
        const payload: StockCreateRequest = {
          product_id: productId,
          variant_id: variantId || null,
          warehouse_id: warehouseId,
          branch_id: branchId || null,
          quantity_on_hand: onHand,
          quantity_reserved: reserved,
          batch_number: batchNumber.trim() || null,
          serial_number: serialNumber.trim() || null,
          manufacture_date: manufactureDate || null,
          expiry_date: expiryDate || null,
          is_active: isActive,
        };
        await stockApi.create(payload);
        toast.success('Stock created', 'Stock record added.');
      }
      router.push('/inventory/stocks');
    } catch (err) {
      toast.error(
        isEdit ? 'Update failed' : 'Create failed',
        err instanceof ApiError ? err.message : 'Unable to save stock record.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!stockId) return;
    setDeleting(true);
    try {
      await stockApi.remove(stockId);
      toast.success('Stock deleted', 'Stock record removed.');
      router.push('/inventory/stocks');
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete stock record.',
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link
            href="/inventory"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Inventory
          </Link>
          <span>/</span>
          <Link
            href="/inventory/stocks"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Stocks
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {isEdit ? 'Edit Stock' : 'New Stock'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/inventory/stocks"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          >
            Cancel
          </Link>
          {isEdit && (
            <button
              type="button"
              disabled={deleting || saving || loading}
              onClick={handleDelete}
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          )}
          <button
            type="submit"
            disabled={saving || loading}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Stock'}
          </button>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white py-16 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading stock details...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Product & Location */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Product &amp; Warehouse Location
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Select the product, optional variant, and warehouse holding this stock.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Product *
                </label>
                <Select
                  ariaLabel="Product"
                  value={productId}
                  onChange={handleProductChange}
                  disabled={isEdit}
                  options={[
                    { value: '', label: 'Select product...' },
                    ...products.map((p) => ({
                      value: p.id,
                      label: `${p.name} (${p.sku})`,
                    })),
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Variant (optional)
                </label>
                <Select
                  ariaLabel="Variant"
                  value={variantId}
                  onChange={setVariantId}
                  disabled={!productId || variants.length === 0}
                  options={[
                    {
                      value: '',
                      label: variants.length === 0 ? 'No variants' : 'None (base product)',
                    },
                    ...variants.map((v) => ({ value: v.id, label: v.name })),
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Warehouse *
                </label>
                <Select
                  ariaLabel="Warehouse"
                  value={warehouseId}
                  onChange={handleWarehouseChange}
                  options={[
                    { value: '', label: 'Select warehouse...' },
                    ...warehouses.map((w) => ({
                      value: w.id,
                      label: `${w.code} — ${w.name}`,
                    })),
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Branch (optional)
                </label>
                <Select
                  ariaLabel="Branch"
                  value={branchId}
                  onChange={setBranchId}
                  options={[
                    { value: '', label: 'None / Inherit from warehouse' },
                    ...branches.map((b) => ({
                      value: b.id,
                      label: `${b.code} — ${b.name}`,
                    })),
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Quantities */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Quantities
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  On-hand and reserved quantities for this warehouse stock line.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold tabular-nums text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                Available: {availableQty}
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Quantity On Hand
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.001"
                  value={quantityOnHand}
                  onChange={(e) => setQuantityOnHand(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Quantity Reserved
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.001"
                  value={quantityReserved}
                  onChange={(e) => setQuantityReserved(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Lot, Serial & Dates */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Batch, Serial &amp; Dates
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Optional lot/serial numbers, manufacture date, and expiration date.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Batch / Lot Number
                </label>
                <input
                  type="text"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  placeholder="e.g. LOT-2026-01"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Serial Number
                </label>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="e.g. SN-000123"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Manufacture Date
                </label>
                <input
                  type="date"
                  value={manufactureDate}
                  onChange={(e) => setManufactureDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Expiry Date
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Active Stock Record
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

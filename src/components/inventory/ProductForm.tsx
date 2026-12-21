"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/Select";
import { ProductTagSection } from "@/components/inventory/ProductTagSection";
import { ProductVariantsSection } from "@/components/inventory/ProductVariantsSection";
import {
  categoryApi,
  productApi,
  unitApi,
  type CategoryResponse,
  type ProductCreateRequest,
  type ProductType,
  type UnitResponse,
} from "@/services/inventory";
import { toast } from "@/stores/useToastStore";
import { ApiError } from "@/types/api.types";

const PRODUCT_TYPE_OPTIONS: {
  value: ProductType;
  label: string;
  hint: string;
}[] = [
  { value: "storable", label: "Storable", hint: "Tracked in warehouse stock" },
  {
    value: "consumable",
    label: "Consumable",
    hint: "Used without strict stock",
  },
  { value: "service", label: "Service", hint: "Non-physical item or labor" },
];

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50";

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div
      onClick={() => onChange(!checked)}
      className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 transition hover:border-primary/30 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:hover:border-[#22D3EE]/30"
    >
      <div>
        <div className="text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
          {label}
        </div>
        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          {description}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={(e) => {
          e.stopPropagation();
          onChange(!checked);
        }}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          checked
            ? "bg-primary dark:bg-[#06B6D4]"
            : "bg-slate-300 dark:bg-white/[0.15]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

interface ProductFormProps {
  productId?: string;
}

export function ProductForm({ productId }: ProductFormProps) {
  const router = useRouter();
  const isEdit = Boolean(productId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [units, setUnits] = useState<UnitResponse[]>([]);

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [productType, setProductType] = useState<ProductType>("storable");
  const [categoryId, setCategoryId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [costPrice, setCostPrice] = useState("0.00");
  const [salePrice, setSalePrice] = useState("0.00");
  const [lowStockThreshold, setLowStockThreshold] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [madeInCountry, setMadeInCountry] = useState("");
  const [description, setDescription] = useState("");
  const [trackBatch, setTrackBatch] = useState(false);
  const [trackExpiry, setTrackExpiry] = useState(false);
  const [trackSerial, setTrackSerial] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      categoryApi
        .list({ limit: 200, is_active: true })
        .catch(() => ({ data: [] })),
      unitApi.list({ limit: 200, is_active: true }).catch(() => ({ data: [] })),
      productId ? productApi.getById(productId) : Promise.resolve(null),
    ])
      .then(([catRes, unitRes, prodRes]) => {
        if (!active) return;
        setCategories(catRes.data ?? []);
        setUnits(unitRes.data ?? []);

        if (prodRes?.data) {
          const p = prodRes.data;
          setName(p.name);
          setSku(p.sku);
          setBarcode(p.barcode ?? "");
          setProductType(p.product_type);
          setCategoryId(p.category_id ?? "");
          setUnitId(p.unit_id ?? "");
          setCostPrice(String(p.cost_price ?? "0.00"));
          setSalePrice(String(p.sale_price ?? "0.00"));
          setLowStockThreshold(
            p.low_stock_threshold !== null &&
              p.low_stock_threshold !== undefined
              ? String(p.low_stock_threshold)
              : "",
          );
          setImageUrl(p.image_url ?? "");
          setMadeInCountry(p.made_in_country ?? "");
          setDescription(p.description ?? "");
          setTrackBatch(p.track_batch);
          setTrackExpiry(p.track_expiry);
          setTrackSerial(p.track_serial);
          setIsActive(p.is_active);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof ApiError ? err.message : "Unable to load product.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [productId]);

  const marginSummary = useMemo(() => {
    const cost = Number(costPrice || 0);
    const sale = Number(salePrice || 0);
    const profit = sale - cost;
    const marginPct = sale > 0 ? (profit / sale) * 100 : 0;
    return {
      profit: Number.isFinite(profit) ? profit : 0,
      marginPct: Number.isFinite(marginPct) ? marginPct : 0,
    };
  }, [costPrice, salePrice]);

  async function processImageFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error(
        "Invalid file",
        "Please select an image file (JPG, PNG, WEBP, GIF).",
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File too large", "Product photo must be 5 MB or smaller.");
      return;
    }
    setUploadingPhoto(true);
    try {
      const res = await productApi.uploadImage(file);
      setImageUrl(res.data.url);
      toast.success("Photo uploaded", file.name);
    } catch (err) {
      toast.error(
        "Upload failed",
        err instanceof ApiError
          ? err.message
          : "Unable to upload product photo.",
      );
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processImageFile(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError("Product name is required.");
      return;
    }
    setNameError(null);

    const payload: ProductCreateRequest = {
      name: trimmedName,
      sku: sku.trim() || null,
      barcode: barcode.trim() || null,
      product_type: productType,
      category_id: categoryId || null,
      unit_id: unitId || null,
      cost_price: Number(costPrice || 0),
      sale_price: Number(salePrice || 0),
      low_stock_threshold:
        lowStockThreshold.trim() !== "" ? Number(lowStockThreshold) : null,
      image_url: imageUrl.trim() || null,
      made_in_country: madeInCountry.trim() || null,
      description: description.trim() || null,
      track_batch: trackBatch,
      track_expiry: trackExpiry,
      track_serial: trackSerial,
      is_active: isActive,
    };

    setSaving(true);
    try {
      if (productId) {
        const res = await productApi.update(productId, payload);
        toast.success("Product updated", res.data.name);
      } else {
        const res = await productApi.create(payload);
        toast.success("Product created", res.data.name);
      }
      router.push("/inventory/products");
    } catch (err) {
      toast.error(
        isEdit ? "Update failed" : "Create failed",
        err instanceof ApiError ? err.message : "Unable to save product.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!productId) return;
    setDeleting(true);
    try {
      await productApi.remove(productId);
      toast.success("Product deleted", name || "Product removed.");
      router.push("/inventory/products");
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : "Unable to delete product.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6">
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
            href="/inventory/products"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Products
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {isEdit ? name || "Edit Product" : "New Product"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/inventory/products"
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
              {deleting ? "Deleting..." : "Delete"}
            </button>
          )}
          <button
            type="submit"
            disabled={saving || loading || uploadingPhoto}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? "Saving..." : isEdit ? "Save Changes" : "Create Product"}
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
          Loading product details...
        </div>
      ) : (
        <div className="space-y-6">
          {/* General Info with Photo beside Product Name */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              General Information
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Core product identity, photo, classification, and unit details.
            </p>

            {/* Top Header Row: Product Name + Type on left, Photo Upload on right */}
            <div className="mt-5 flex flex-col-reverse gap-5 sm:flex-row sm:items-start">
              <div className="flex-1 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (nameError) setNameError(null);
                    }}
                    placeholder="e.g. Wireless Barcode Scanner"
                    className={INPUT_CLASS}
                  />
                  {nameError && (
                    <p className="mt-1 text-xs text-rose-500">{nameError}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Product Type
                  </label>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {PRODUCT_TYPE_OPTIONS.map((opt) => {
                      const active = productType === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setProductType(opt.value)}
                          className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                            active
                              ? "border-primary bg-primary/5 ring-1 ring-primary/30 dark:border-[#22D3EE] dark:bg-[#22D3EE]/10 dark:ring-[#22D3EE]/30"
                              : "border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:hover:border-white/20"
                          }`}
                        >
                          <div
                            className={`text-xs font-semibold ${
                              active
                                ? "text-primary dark:text-[#22D3EE]"
                                : "text-slate-800 dark:text-slate-200"
                            }`}
                          >
                            {opt.label}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {opt.hint}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Compact Square Photo Upload right beside Name */}
              <div className="w-full shrink-0 sm:w-36">
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Photo
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() =>
                    !uploadingPhoto && fileInputRef.current?.click()
                  }
                  title="Click or drag photo (JPG, PNG, WEBP, GIF · max 5 MB)"
                  className={`group relative flex h-36 w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition sm:w-36 ${
                    dragOver
                      ? "border-primary bg-primary/5 dark:border-[#22D3EE] dark:bg-[#22D3EE]/10"
                      : "border-slate-200 bg-slate-50/70 hover:border-primary/50 dark:border-white/[0.12] dark:bg-[#080F1F]/60 dark:hover:border-[#22D3EE]/40"
                  }`}
                >
                  {imageUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imageUrl}
                        alt={name || "Product preview"}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#080F1F]/60 opacity-0 backdrop-blur-[2px] transition group-hover:opacity-100">
                        <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-900 shadow">
                          Change
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setImageUrl("");
                          }}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow hover:bg-rose-700"
                        >
                          Remove
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="px-2 text-center">
                      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-[#06B6D4]/15 dark:text-[#22D3EE]">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="17 8 12 3 7 8" />
                          <line x1="12" y1="3" x2="12" y2="15" />
                        </svg>
                      </div>
                      <p className="mt-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {uploadingPhoto ? "Uploading..." : "Upload Photo"}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        Max 5 MB
                      </p>
                    </div>
                  )}

                  {uploadingPhoto && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#080F1F]/50 text-[11px] font-semibold text-white backdrop-blur-[2px]">
                      Uploading...
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  SKU (optional)
                </label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Auto-generated if blank"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Barcode (optional)
                </label>
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="Auto-generated if enabled"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <Select
                  ariaLabel="Category"
                  value={categoryId}
                  onChange={setCategoryId}
                  options={[
                    { value: "", label: "None" },
                    ...categories.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Unit of Measure
                </label>
                <Select
                  ariaLabel="Unit of Measure"
                  value={unitId}
                  onChange={setUnitId}
                  options={[
                    { value: "", label: "None" },
                    ...units.map((u) => ({
                      value: u.id,
                      label: `${u.name} (${u.symbol})`,
                    })),
                  ]}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Made in Country (optional)
                </label>
                <input
                  type="text"
                  value={madeInCountry}
                  onChange={(e) => setMadeInCountry(e.target.value)}
                  placeholder="e.g. Cambodia, Japan, USA"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Product specifications, packaging notes, or internal remarks..."
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>
          {/* Pricing & Stock */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Pricing &amp; Stock Policy
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Configure purchase cost, selling price, and low-stock alert
                  threshold.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold tabular-nums text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                Profit: ${marginSummary.profit.toFixed(2)} (
                {marginSummary.marginPct.toFixed(1)}%)
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Cost Price ($)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Sale Price ($)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Low Stock Threshold
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  placeholder="Settings default"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Tracking & Status */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-2 dark:border-cyan-500/15 dark:bg-[#111C35]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Inventory Tracking
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Enable lot, expiry, or serial traceability for stock movements.
              </p>

              <div className="mt-4 space-y-3">
                <ToggleRow
                  label="Track Batch / Lot Numbers"
                  description="Require batch or lot codes when receiving and transferring stock."
                  checked={trackBatch}
                  onChange={setTrackBatch}
                />
                <ToggleRow
                  label="Track Expiry Dates"
                  description="Capture expiration dates for perishable or regulated products."
                  checked={trackExpiry}
                  onChange={setTrackExpiry}
                />
                <ToggleRow
                  label="Track Serial Numbers"
                  description="Assign unique serial numbers per individual unit."
                  checked={trackSerial}
                  onChange={setTrackSerial}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Visibility &amp; Status
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Inactive products are hidden from new transactions.
              </p>

              <div className="mt-4">
                <ToggleRow
                  label={isActive ? "Active Product" : "Inactive Product"}
                  description={
                    isActive
                      ? "Available for sales, purchases, and stock operations."
                      : "Archived from active selection lists."
                  }
                  checked={isActive}
                  onChange={setIsActive}
                />
              </div>
            </div>
          </div>

          {productId && <ProductVariantsSection productId={productId} />}
          {/* Product Tag (QR + Code 39 Barcode) */}
          {(barcode.trim() || sku.trim() || productId) && (
            <ProductTagSection
              code={barcode.trim() || sku.trim()}
              productName={name}
              productId={productId}
            />
          )}
        </div>
      )}
    </form>
  );
}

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
import { ProductDetailSection } from "@/components/inventory/ProductDetailSection";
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

  const selectedCategoryName = useMemo(
    () => categories.find((c) => c.id === categoryId)?.name ?? "Uncategorized",
    [categories, categoryId],
  );

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-6xl space-y-5">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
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
          <span className="truncate font-semibold text-slate-900 dark:text-[#F1F5F9]">
            {isEdit ? name || "Edit Product" : "New Product"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/inventory/products"
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#111C35] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
          >
            Cancel
          </Link>
          {isEdit && productId && (
            <Link
              href={`/inventory/products/${productId}/view`}
              className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#111C35] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
            >
              View Page
            </Link>
          )}
          {isEdit && (
            <button
              type="button"
              disabled={deleting || saving || loading}
              onClick={handleDelete}
              className="inline-flex h-9 items-center rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
          )}
          <button
            type="submit"
            disabled={saving || loading || uploadingPhoto}
            className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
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
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-white/[0.06]" />
          <div className="h-[460px] animate-pulse rounded-3xl bg-slate-200/70 dark:bg-white/[0.06]" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Unified Product Card matching Detail View */}
          <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            {/* Top Hero Header: Product Image + Summary (No Barcode) */}
            <div className="flex flex-col gap-5 border-b border-slate-100 bg-gradient-to-br from-slate-50/90 via-white to-primary/[0.04] p-4 sm:p-6 md:flex-row md:items-center md:gap-7 dark:border-white/[0.08] dark:from-[#0D162B] dark:via-[#111C35] dark:to-[#22D3EE]/[0.05]">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
                className="hidden"
              />

              {/* Image Showcase + Explicit Controls (Works cleanly on Mobile & Desktop) */}
              <div className="w-full shrink-0 md:w-52">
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
                  className={`group relative flex h-56 w-full cursor-pointer items-center justify-center overflow-hidden rounded-2xl border bg-white p-3 shadow-2xs transition md:h-48 dark:bg-[#080F1F] ${
                    dragOver
                      ? "border-primary bg-primary/5 dark:border-[#22D3EE] dark:bg-[#22D3EE]/10"
                      : "border-slate-200/80 hover:border-primary/40 dark:border-white/[0.1] dark:hover:border-[#22D3EE]/40"
                  }`}
                >
                  {imageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={imageUrl}
                      alt={name || "Product preview"}
                      className="h-full w-full rounded-xl object-contain transition duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="px-3 text-center">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary dark:bg-[#06B6D4]/15 dark:text-[#22D3EE]">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="20"
                          height="20"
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
                      <p className="mt-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {uploadingPhoto ? "Uploading..." : "Click or drag photo"}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        JPG, PNG, WEBP · Max 5 MB
                      </p>
                    </div>
                  )}

                  {uploadingPhoto && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#080F1F]/50 text-xs font-semibold text-white backdrop-blur-[2px]">
                      Uploading...
                    </div>
                  )}
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-8 flex-1 items-center justify-center rounded-xl border border-slate-200/90 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-primary/40 hover:text-primary disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200 dark:hover:border-[#22D3EE]/40 dark:hover:text-[#22D3EE]"
                  >
                    {imageUrl ? "Change Photo" : "Upload Photo"}
                  </button>
                  {imageUrl && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => setImageUrl("")}
                      className="inline-flex h-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* Product Title & Stat Cards */}
              <div className="min-w-0 flex-1 space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-[#F1F5F9]">
                    {name.trim() || (isEdit ? "Untitled Product" : "Create New Product")}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isActive
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isActive ? "bg-emerald-500" : "bg-slate-400"
                      }`}
                    />
                    {isActive ? "Active" : "Inactive"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 dark:border-white/[0.08] dark:bg-[#080F1F]/70">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      SKU
                    </div>
                    <div className="mt-0.5 truncate font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                      #{sku.trim() || "AUTO-SKU"}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 dark:border-white/[0.08] dark:bg-[#080F1F]/70">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Category
                    </div>
                    <div className="mt-0.5 truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {selectedCategoryName}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 dark:border-white/[0.08] dark:bg-[#080F1F]/70">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Sale Price
                    </div>
                    <div className="mt-0.5 text-sm font-bold tabular-nums text-primary dark:text-[#22D3EE]">
                      ${(Number(salePrice) || 0).toFixed(2)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 dark:border-white/[0.08] dark:bg-[#080F1F]/70">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Margin
                    </div>
                    <div
                      className={`mt-0.5 truncate text-xs font-bold tabular-nums ${
                        marginSummary.profit >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      ${marginSummary.profit.toFixed(2)} (
                      {marginSummary.marginPct.toFixed(1)}%)
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Drag &amp; drop a photo onto the preview box or use the buttons below it to update the product image.
                </p>
              </div>
            </div>

            {/* Form Body */}
            <div className="space-y-6 p-4 sm:p-6">
                <div>
                  <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    General Information
                  </h2>
                  <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-slate-50/40 p-5 dark:border-white/[0.08] dark:bg-[#080F1F]/40">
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
                        <p className="mt-1 text-xs text-rose-500">
                          {nameError}
                        </p>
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
                                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-white/[0.08] dark:bg-[#080F1F]/80 dark:hover:border-white/20"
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

                    <div className="grid gap-4 sm:grid-cols-2">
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
                            ...categories.map((c) => ({
                              value: c.id,
                              label: c.name,
                            })),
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
                </div>

                <div>
                  <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Pricing &amp; Stock Policy
                  </h2>
                  <div className="grid gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/40 p-5 sm:grid-cols-3 dark:border-white/[0.08] dark:bg-[#080F1F]/40">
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

              <div className="grid gap-6 lg:grid-cols-2">
                <div>
                  <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Inventory Tracking
                  </h2>
                  <div className="space-y-2.5">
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

                <div>
                  <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Visibility &amp; Status
                  </h2>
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
          </div>

          {productId && <ProductDetailSection productId={productId} />}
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

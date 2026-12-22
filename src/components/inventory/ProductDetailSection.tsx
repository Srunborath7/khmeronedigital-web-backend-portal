'use client';

import { useEffect, useState } from 'react';
import { RichTextEditor } from '@/components/ui/RichTextEditor';
import { Select } from '@/components/ui/Select';
import {
  brandApi,
  productDetailApi,
  type BrandResponse,
  type ProductDetailUpdateRequest,
} from '@/services/inventory';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

interface SpecRow {
  key: string;
  value: string;
}

export function ProductDetailSection({ productId }: { productId: string }) {
  const [brands, setBrands] = useState<BrandResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [brandId, setBrandId] = useState('');
  const [modelNumber, setModelNumber] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [originCountry, setOriginCountry] = useState('');
  const [warrantyMonths, setWarrantyMonths] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [lengthCm, setLengthCm] = useState('');
  const [widthCm, setWidthCm] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [notes, setNotes] = useState('');
  const [specs, setSpecs] = useState<SpecRow[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      brandApi.list({ limit: 200, is_active: true }).catch(() => ({ data: [] })),
      productDetailApi.getByProduct(productId).catch((err) => {
        if (err instanceof ApiError && err.status === 404) return { data: null };
        throw err;
      }),
    ])
      .then(([brandRes, detailRes]) => {
        if (!active) return;
        setBrands(brandRes.data ?? []);
        const d = detailRes.data;
        if (d) {
          setBrandId(d.brand_id ?? '');
          setModelNumber(d.model_number ?? '');
          setManufacturer(d.manufacturer ?? '');
          setOriginCountry(d.origin_country ?? '');
          setWarrantyMonths(
            d.warranty_months !== null && d.warranty_months !== undefined
              ? String(d.warranty_months)
              : ''
          );
          setWeightKg(d.weight_kg !== null && d.weight_kg !== undefined ? String(d.weight_kg) : '');
          setLengthCm(d.length_cm !== null && d.length_cm !== undefined ? String(d.length_cm) : '');
          setWidthCm(d.width_cm !== null && d.width_cm !== undefined ? String(d.width_cm) : '');
          setHeightCm(d.height_cm !== null && d.height_cm !== undefined ? String(d.height_cm) : '');
          setNotes(d.notes ?? '');
          const specEntries = Object.entries(d.specifications ?? {}).map(([key, value]) => ({
            key,
            value: String(value ?? ''),
          }));
          setSpecs(specEntries);
        }
      })
      .catch((err) => {
        if (!active) return;
        toast.error(
          'Load failed',
          err instanceof ApiError ? err.message : 'Unable to load product details.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [productId]);

  function addSpecRow() {
    setSpecs((prev) => [...prev, { key: '', value: '' }]);
  }

  function updateSpecRow(index: number, field: 'key' | 'value', val: string) {
    setSpecs((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: val } : row))
    );
  }

  function removeSpecRow(index: number) {
    setSpecs((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSaveDetail() {
    setSaving(true);
    const specMap: Record<string, string> = {};
    for (const row of specs) {
      const k = row.key.trim();
      if (k) specMap[k] = row.value.trim();
    }

    const payload: ProductDetailUpdateRequest = {
      brand_id: brandId || null,
      model_number: modelNumber.trim() || null,
      manufacturer: manufacturer.trim() || null,
      origin_country: originCountry.trim() || null,
      warranty_months: warrantyMonths.trim() !== '' ? Number(warrantyMonths) : null,
      weight_kg: weightKg.trim() !== '' ? Number(weightKg) : null,
      length_cm: lengthCm.trim() !== '' ? Number(lengthCm) : null,
      width_cm: widthCm.trim() !== '' ? Number(widthCm) : null,
      height_cm: heightCm.trim() !== '' ? Number(heightCm) : null,
      specifications: specMap,
      notes: notes.trim() || null,
    };

    try {
      await productDetailApi.upsertByProduct(productId, payload);
      toast.success('Product detail saved', 'Specifications and dimensions updated.');
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save product detail.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Product Detail &amp; Specifications
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Brand, manufacturer, origin country, physical dimensions, warranty, and custom specs.
          </p>
        </div>
        <button
          type="button"
          disabled={loading || saving}
          onClick={handleSaveDetail}
          className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Detail'}
        </button>
      </div>

      {loading ? (
        <div className="py-8 text-center text-xs text-slate-400">
          Loading product details...
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Brand
              </label>
              <Select
                ariaLabel="Brand"
                value={brandId}
                onChange={setBrandId}
                placeholder="Select brand..."
                options={[
                  { value: '', label: 'None' },
                  ...brands.map((b) => ({ value: b.id, label: b.name })),
                ]}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Model Number
              </label>
              <input
                type="text"
                value={modelNumber}
                onChange={(e) => setModelNumber(e.target.value)}
                placeholder="e.g. TP-3250"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Manufacturer
              </label>
              <input
                type="text"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="e.g. Code Soft Co."
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Origin Country
              </label>
              <input
                type="text"
                value={originCountry}
                onChange={(e) => setOriginCountry(e.target.value)}
                placeholder="e.g. Cambodia, Japan, USA"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Warranty (months)
              </label>
              <input
                type="number"
                min="0"
                value={warrantyMonths}
                onChange={(e) => setWarrantyMonths(e.target.value)}
                placeholder="e.g. 12"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Weight (kg)
              </label>
              <input
                type="number"
                min="0"
                step="0.001"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="e.g. 1.250"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Length (cm)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={lengthCm}
                onChange={(e) => setLengthCm(e.target.value)}
                placeholder="0.00"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Width (cm)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={widthCm}
                onChange={(e) => setWidthCm(e.target.value)}
                placeholder="0.00"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Height (cm)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="0.00"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {/* Custom Specifications */}
          <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-white/[0.08]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Technical Specifications
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Key-value attributes such as material, voltage, color, or capacity.
                </p>
              </div>
              <button
                type="button"
                onClick={addSpecRow}
                className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:hover:bg-white/[0.06]"
              >
                + Add Spec
              </button>
            </div>

            {specs.length > 0 && (
              <div className="space-y-2">
                {specs.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={row.key}
                      onChange={(e) => updateSpecRow(idx, 'key', e.target.value)}
                      placeholder="Key (e.g. Color)"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) => updateSpecRow(idx, 'value', e.target.value)}
                      placeholder="Value (e.g. Matte Black)"
                      className={INPUT_CLASS}
                    />
                    <button
                      type="button"
                      onClick={() => removeSpecRow(idx)}
                      aria-label="Remove specification"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <RichTextEditor
            label="Detail Notes"
            value={notes}
            onChange={setNotes}
            placeholder="Packaging instructions, handling notes, or supplier remarks..."
            minHeight={140}
          />
        </div>
      )}
    </div>
  );
}

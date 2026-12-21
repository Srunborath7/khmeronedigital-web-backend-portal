'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/Select';
import {
  supplierApi,
  supplierTypeApi,
  type SupplierCreateRequest,
  type SupplierTypeResponse,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

interface SupplierFormProps {
  supplierId?: string;
}

export function SupplierForm({ supplierId }: SupplierFormProps) {
  const router = useRouter();
  const isEdit = Boolean(supplierId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [supplierTypes, setSupplierTypes] = useState<SupplierTypeResponse[]>([]);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [supplierTypeId, setSupplierTypeId] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [taxId, setTaxId] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      supplierTypeApi
        .list({ limit: 200, is_active: true })
        .catch(() => ({ data: [] })),
      supplierId ? supplierApi.getById(supplierId) : Promise.resolve(null),
    ])
      .then(([typeRes, supRes]) => {
        if (!active) return;
        setSupplierTypes(typeRes.data ?? []);

        if (supRes?.data) {
          const s = supRes.data;
          setName(s.name);
          setCode(s.code ?? '');
          setSupplierTypeId(s.supplier_type_id ?? '');
          setContactName(s.contact_name ?? '');
          setPhone(s.phone ?? '');
          setEmail(s.email ?? '');
          setTaxId(s.tax_id ?? '');
          setAddress(s.address ?? '');
          setNotes(s.notes ?? '');
          setIsActive(s.is_active);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof ApiError ? err.message : 'Unable to load supplier.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [supplierId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setNameError('Supplier name must be at least 2 characters.');
      return;
    }
    setNameError(null);

    const payload: SupplierCreateRequest = {
      name: trimmedName,
      code: code.trim() || null,
      supplier_type_id: supplierTypeId || null,
      contact_name: contactName.trim() || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
      tax_id: taxId.trim() || null,
      address: address.trim() || null,
      notes: notes.trim() || null,
      is_active: isActive,
    };

    setSaving(true);
    try {
      if (supplierId) {
        const res = await supplierApi.update(supplierId, payload);
        toast.success('Supplier updated', res.data.name);
      } else {
        const res = await supplierApi.create(payload);
        toast.success('Supplier created', res.data.name);
      }
      router.push('/suppliers/list');
    } catch (err) {
      toast.error(
        isEdit ? 'Update failed' : 'Create failed',
        err instanceof ApiError ? err.message : 'Unable to save supplier.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!supplierId) return;
    setDeleting(true);
    try {
      await supplierApi.remove(supplierId);
      toast.success('Supplier deleted', name || 'Supplier removed.');
      router.push('/suppliers/list');
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete supplier.',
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
            href="/suppliers"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            Suppliers
          </Link>
          <span>/</span>
          <Link
            href="/suppliers/list"
            className="transition hover:text-primary dark:hover:text-[#22D3EE]"
          >
            List
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {isEdit ? name || 'Edit Supplier' : 'New Supplier'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/suppliers/list"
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
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Supplier'}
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
          Loading supplier details...
        </div>
      ) : (
        <div className="space-y-6">
          {/* General Info */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Supplier Information
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Vendor identity, supplier type, and tax registration details.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Supplier Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  placeholder="e.g. Angkor Beverage Co., Ltd"
                  className={INPUT_CLASS}
                />
                {nameError && (
                  <p className="mt-1 text-xs text-rose-500">{nameError}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Supplier Code (optional)
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. SUP-001"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Supplier Type
                </label>
                <Select
                  ariaLabel="Supplier Type"
                  value={supplierTypeId}
                  onChange={setSupplierTypeId}
                  options={[
                    { value: '', label: 'None' },
                    ...supplierTypes.map((t) => ({ value: t.id, label: t.name })),
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tax ID / VAT (optional)
                </label>
                <input
                  type="text"
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  placeholder="e.g. K001-901234567"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex items-end">
                <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-2.5 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Active Supplier
                </label>
              </div>
            </div>
          </div>

          {/* Contact & Address */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Contact &amp; Address
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Primary contact person, phone, email, and business address.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Contact Person
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="e.g. Sok Dara"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Phone
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+855 12 345 678"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vendor@example.com"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, Sangkat, Khan, City..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Payment terms, lead time, or remarks..."
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

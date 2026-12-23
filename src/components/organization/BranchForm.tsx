'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/Select';
import {
  branchApi,
  companyApi,
  type BranchCreateRequest,
  type CompanyResponse,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

interface BranchFormProps {
  branchId?: string;
}

export function BranchForm({ branchId }: BranchFormProps) {
  const router = useRouter();
  const isEdit = Boolean(branchId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    phone?: string;
    email?: string;
  }>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      companyApi.list({ limit: 100 }).catch(() => ({ data: [] })),
      branchId ? branchApi.getById(branchId) : Promise.resolve(null),
    ])
      .then(([compRes, branchRes]) => {
        if (!active) return;
        setCompanies(compRes.data ?? []);
        if (branchRes?.data) {
          const b = branchRes.data;
          setCode(b.code);
          setName(b.name);
          setCompanyId(b.company_id ?? '');
          setPhone(b.phone ?? '');
          setEmail(b.email ?? '');
          setAddress(b.address ?? '');
          setOwnerName(b.owner_name ?? '');
          setOwnerPhone(b.owner_phone ?? '');
          setOwnerEmail(b.owner_email ?? '');
          setIsActive(b.is_active);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof ApiError ? err.message : 'Unable to load branch.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [branchId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (name.trim().length < 2) {
      errs.name = 'Minimum 2 characters';
    }
    if (phone.trim() && !/^\+?[1-9]\d{6,14}$/.test(phone.trim())) {
      errs.phone = 'Invalid phone format';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Invalid email address';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    const payload: BranchCreateRequest = {
      name: name.trim(),
      company_id: companyId || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
      address: address.trim() || null,
      owner_name: ownerName.trim() || null,
      owner_phone: ownerPhone.trim() || null,
      owner_email: ownerEmail.trim() || null,
      is_active: isActive,
    };

    try {
      if (branchId) {
        await branchApi.update(branchId, payload);
        toast.success('Branch updated', payload.name);
      } else {
        await branchApi.create(payload);
        toast.success('Branch created', payload.name);
      }
      router.push('/organization/branch');
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save branch.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!branchId) return;
    setDeleting(true);
    try {
      await branchApi.remove(branchId);
      toast.success('Branch deleted', name || 'Branch removed.');
      router.push('/organization/branch');
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete branch.'
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="w-full space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Link
              href="/organization"
              className="transition hover:text-primary dark:hover:text-[#22D3EE]"
            >
              Organization
            </Link>
            <span>/</span>
            <Link
              href="/organization/branch"
              className="transition hover:text-primary dark:hover:text-[#22D3EE]"
            >
              Branch
            </Link>
            <span>/</span>
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {isEdit ? code || name || 'Edit Branch' : 'New Branch'}
            </span>
          </div>
          <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            {isEdit ? `Edit Branch${code ? ` (${code})` : ''}` : 'Create New Branch'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/organization/branch"
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          >
            Cancel
          </Link>
          {isEdit && (
            <button
              type="button"
              disabled={deleting || saving || loading}
              onClick={handleDelete}
              className="inline-flex h-9 items-center rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          )}
          <button
            type="submit"
            disabled={saving || loading}
            className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Branch'}
          </button>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-cyan-500/15 dark:bg-[#111C35]">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-11 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.06]"
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                className={`block text-xs font-medium ${
                  fieldErrors.name
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Branch Name *
                {fieldErrors.name && (
                  <span className="ml-1.5 font-normal">({fieldErrors.name})</span>
                )}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) {
                    setFieldErrors((p) => ({ ...p, name: undefined }));
                  }
                }}
                placeholder="e.g. Phnom Penh HQ"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Company
              </label>
              <Select
                ariaLabel="Company"
                value={companyId}
                onChange={setCompanyId}
                options={[
                  { value: '', label: 'None' },
                  ...companies.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <label
                className={`block text-xs font-medium ${
                  fieldErrors.phone
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Branch Phone
                {fieldErrors.phone && (
                  <span className="ml-1.5 font-normal">({fieldErrors.phone})</span>
                )}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (fieldErrors.phone) {
                    setFieldErrors((p) => ({ ...p, phone: undefined }));
                  }
                }}
                placeholder="+85523123456"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label
                className={`block text-xs font-medium ${
                  fieldErrors.email
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Branch Email
                {fieldErrors.email && (
                  <span className="ml-1.5 font-normal">({fieldErrors.email})</span>
                )}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((p) => ({ ...p, email: undefined }));
                  }
                }}
                placeholder="branch@khmeronedigital.com"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, District, City"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Branch Manager / Owner Name
              </label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Sok Dara"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Manager Phone
              </label>
              <input
                type="tel"
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="+85512345678"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Manager Email
              </label>
              <input
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="manager@khmeronedigital.com"
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
                Active branch
              </label>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

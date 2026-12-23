'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/Select';
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import {
  branchApi,
  companyApi,
  warehouseApi,
  type BranchResponse,
  type CompanyResponse,
  type WarehouseCreateRequest,
  type WarehouseType,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const TYPE_OPTIONS: { value: WarehouseType; label: string }[] = [
  { value: 'main', label: 'Main' },
  { value: 'branch', label: 'Branch' },
  { value: 'transit', label: 'Transit' },
  { value: 'cold_storage', label: 'Cold Storage' },
  { value: 'virtual', label: 'Virtual' },
];

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

interface WarehouseFormProps {
  warehouseId?: string;
}

export function WarehouseForm({ warehouseId }: WarehouseFormProps) {
  const router = useRouter();
  const isEdit = Boolean(warehouseId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [warehouseType, setWarehouseType] = useState<WarehouseType>('main');
  const [branchId, setBranchId] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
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
      branchApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      companyApi.list({ limit: 100 }).catch(() => ({ data: [] })),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      warehouseId ? warehouseApi.getById(warehouseId) : Promise.resolve(null),
    ])
      .then(([brRes, compRes, empRes, whRes]) => {
        if (!active) return;
        setBranches(brRes.data ?? []);
        setCompanies(compRes.data ?? []);
        setEmployees(empRes.data ?? []);
        if (whRes?.data) {
          const wh = whRes.data;
          setCode(wh.code);
          setName(wh.name);
          setWarehouseType(wh.warehouse_type);
          setBranchId(wh.branch_id ?? '');
          setCompanyId(wh.company_id ?? '');
          setManagerId(wh.manager_id ?? '');
          setPhone(wh.phone ?? '');
          setEmail(wh.email ?? '');
          setAddress(wh.address ?? '');
          setDescription(wh.description ?? '');
          setIsActive(wh.is_active);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof ApiError ? err.message : 'Unable to load warehouse.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [warehouseId]);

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
    const payload: WarehouseCreateRequest = {
      name: name.trim(),
      warehouse_type: warehouseType,
      branch_id: branchId || null,
      company_id: companyId || null,
      manager_id: managerId || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
      address: address.trim() || null,
      description: description.trim() || null,
      is_active: isActive,
    };

    try {
      if (warehouseId) {
        await warehouseApi.update(warehouseId, payload);
        toast.success('Warehouse updated', payload.name);
      } else {
        await warehouseApi.create(payload);
        toast.success('Warehouse created', payload.name);
      }
      router.push('/organization/warehouse');
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save warehouse.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!warehouseId) return;
    setDeleting(true);
    try {
      await warehouseApi.remove(warehouseId);
      toast.success('Warehouse deleted', name || 'Warehouse removed.');
      router.push('/organization/warehouse');
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete warehouse.'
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
              href="/organization/warehouse"
              className="transition hover:text-primary dark:hover:text-[#22D3EE]"
            >
              Warehouse
            </Link>
            <span>/</span>
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {isEdit ? code || name || 'Edit Warehouse' : 'New Warehouse'}
            </span>
          </div>
          <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            {isEdit
              ? `Edit Warehouse${code ? ` (${code})` : ''}`
              : 'Create New Warehouse'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/organization/warehouse"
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
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Warehouse'}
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
          {Array.from({ length: 5 }).map((_, i) => (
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
                Warehouse Name *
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
                placeholder="e.g. Main Phnom Penh Warehouse"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Warehouse Type
              </label>
              <Select
                ariaLabel="Warehouse Type"
                value={warehouseType}
                onChange={(v) => setWarehouseType(v as WarehouseType)}
                options={TYPE_OPTIONS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Branch
              </label>
              <Select
                ariaLabel="Branch"
                value={branchId}
                onChange={setBranchId}
                options={[
                  { value: '', label: 'None' },
                  ...branches.map((b) => ({
                    value: b.id,
                    label: `${b.code} — ${b.name}`,
                  })),
                ]}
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
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Manager
              </label>
              <Select
                ariaLabel="Warehouse Manager"
                value={managerId}
                onChange={setManagerId}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...employees.map((e) => ({
                    value: e.id,
                    label: `${e.first_name} ${e.last_name} (${e.employee_code})`,
                  })),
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
                Phone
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
                Email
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
                placeholder="warehouse@khmeronedigital.com"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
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

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Storage notes or warehouse purpose..."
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
                Active warehouse
              </label>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

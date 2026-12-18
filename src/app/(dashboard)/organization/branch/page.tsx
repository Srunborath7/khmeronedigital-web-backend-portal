'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  DataTable,
  TableActionsMenu,
  reorderList,
  type DataTableColumn,
  type TableActionItem,
} from '@/components/ui/DataTable';
import { Select } from '@/components/ui/Select';
import {
  branchApi,
  companyApi,
  type BranchCreateRequest,
  type BranchResponse,
  type CompanyResponse,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

export default function OrganizationBranchPage() {
  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<BranchResponse | null>(null);
  const [saving, setSaving] = useState(false);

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

  const fetchData = useCallback(async () => {
    const [branchRes, compRes] = await Promise.all([
      branchApi.list({
        limit: 200,
        is_active:
          statusFilter === 'all' ? undefined : statusFilter === 'active',
      }),
      companyApi.list({ limit: 100 }).catch(() => ({ data: [] })),
    ]);
    return {
      branches: branchRes.data ?? [],
      companies: compRes.data ?? [],
    };
  }, [statusFilter]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const data = await fetchData();
      setBranches(data.branches);
      setCompanies(data.companies);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load branches.');
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  useEffect(() => {
    let active = true;
    fetchData()
      .then((data) => {
        if (!active) return;
        setBranches(data.branches);
        setCompanies(data.companies);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load branches.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const companyMap = useMemo(() => {
    const map = new Map<string, CompanyResponse>();
    for (const c of companies) map.set(c.id, c);
    return map;
  }, [companies]);

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        (b.address ?? '').toLowerCase().includes(q) ||
        (b.email ?? '').toLowerCase().includes(q) ||
        (b.owner_name ?? '').toLowerCase().includes(q)
    );
  }, [branches, search]);

  const stats = useMemo(() => {
    const active = branches.filter((b) => b.is_active).length;
    return {
      total: branches.length,
      active,
      inactive: branches.length - active,
    };
  }, [branches]);

  function openCreate() {
    setEditing(null);
    setName('');
    setCompanyId(companies[0]?.id ?? '');
    setPhone('');
    setEmail('');
    setAddress('');
    setOwnerName('');
    setOwnerPhone('');
    setOwnerEmail('');
    setIsActive(true);
    setFieldErrors({});
    setShowForm(true);
  }

  function openEdit(branch: BranchResponse) {
    setEditing(branch);
    setName(branch.name);
    setCompanyId(branch.company_id ?? '');
    setPhone(branch.phone ?? '');
    setEmail(branch.email ?? '');
    setAddress(branch.address ?? '');
    setOwnerName(branch.owner_name ?? '');
    setOwnerPhone(branch.owner_phone ?? '');
    setOwnerEmail(branch.owner_email ?? '');
    setIsActive(branch.is_active);
    setFieldErrors({});
    setShowForm(true);
  }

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
      if (editing) {
        await branchApi.update(editing.id, payload);
        toast.success('Branch updated', payload.name);
      } else {
        await branchApi.create(payload);
        toast.success('Branch created', payload.name);
      }
      setShowForm(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save branch.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSelected() {
    if (selectedIds.length === 0) return;
    setActing(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map((id) => branchApi.remove(id))
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(
          'Branches deleted',
          `${succeeded} branch${succeeded > 1 ? 'es' : ''} deleted.`
        );
      }
      if (failed > 0) {
        toast.error(
          'Some deletes failed',
          `${failed} branch${failed > 1 ? 'es' : ''} could not be deleted.`
        );
      }
      await reload();
    } finally {
      setActing(false);
    }
  }

  const tableActions: TableActionItem[] = [
    ...(selectedIds.length === 1
      ? [
          {
            label: 'Edit',
            onClick: () => {
              const target = branches.find((b) => b.id === selectedIds[0]);
              if (target) openEdit(target);
            },
          },
        ]
      : []),
    {
      label: selectedIds.length > 1 ? `Delete (${selectedIds.length})` : 'Delete',
      destructive: true,
      disabled: acting,
      onClick: handleDeleteSelected,
    },
  ];

  const columns: DataTableColumn<BranchResponse>[] = [
    {
      key: 'branch',
      header: 'Branch',
      render: (b) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
              {b.code}
            </span>
            <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
              {b.name}
            </span>
          </div>
          {b.address && (
            <div className="mt-0.5 max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
              {b.address}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (b) =>
        b.company_id ? (companyMap.get(b.company_id)?.name ?? '—') : '—',
    },
    {
      key: 'contact',
      header: 'Contact',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (b) => (
        <div>
          <div>{b.phone ?? '—'}</div>
          {b.email && <div className="text-[11px] text-slate-400">{b.email}</div>}
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Branch Manager',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (b) => (
        <div>
          <div>{b.owner_name ?? '—'}</div>
          {b.owner_phone && (
            <div className="text-[11px] text-slate-400">{b.owner_phone}</div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (b) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            b.is_active
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
          }`}
        >
          {b.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Branches
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configure office branches, regional locations, and branch contacts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <TableActionsMenu
            selectedCount={selectedIds.length}
            actions={tableActions}
            onClear={() => setSelectedIds([])}
            disabled={acting}
          />
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Branch
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Branches
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.active}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Inactive
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-500 dark:text-slate-400">
            {stats.inactive}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by code, name, address, email, or manager..."
          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />
        <div className="w-40">
          <Select
            ariaLabel="Filter by status"
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as 'all' | 'active' | 'inactive')}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>
      </div>

      {/* Table */}
      <DataTable
        rows={filteredBranches}
        columns={columns}
        loading={loading}
        loadingText="Loading branches..."
        emptyText='No branches found. Click "+ Add Branch" to create one.'
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        onRowClick={openEdit}
        onReorder={(fromId, toId) =>
          setBranches((prev) => reorderList(prev, fromId, toId))
        }
      />

      {/* Create / Edit Branch Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowForm(false)}
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {editing ? `Edit Branch (${editing.code})` : 'Add Branch'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Branch code is generated automatically when created.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Branch'}
                </button>
              </div>
            </div>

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
                  placeholder="Select company (optional)"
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
                  placeholder="+85512345678"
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
                  placeholder="branch@company.com"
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
                  placeholder="Street, Sangkat, Khan, City..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Branch Manager Name
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Optional"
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
                  placeholder="manager@company.com"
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
          </form>
        </div>
      )}
    </div>
  );
}

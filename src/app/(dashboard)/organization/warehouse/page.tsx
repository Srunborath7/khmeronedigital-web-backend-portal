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
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import {
  branchApi,
  companyApi,
  warehouseApi,
  type BranchResponse,
  type CompanyResponse,
  type WarehouseCreateRequest,
  type WarehouseResponse,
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

const TYPE_BADGE: Record<WarehouseType, string> = {
  main: 'bg-primary/10 text-primary border border-primary/20 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE] dark:border-[#22D3EE]/30',
  branch: 'bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  transit: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  cold_storage: 'bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30',
  virtual: 'bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

export default function OrganizationWarehousePage() {
  const [warehouses, setWarehouses] = useState<WarehouseResponse[]>([]);
  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | WarehouseType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<WarehouseResponse | null>(null);
  const [saving, setSaving] = useState(false);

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

  const fetchData = useCallback(async () => {
    const [whRes, branchRes, compRes, empRes] = await Promise.all([
      warehouseApi.list({
        limit: 200,
        warehouse_type: typeFilter === 'all' ? undefined : typeFilter,
        is_active:
          statusFilter === 'all' ? undefined : statusFilter === 'active',
      }),
      branchApi.list({ limit: 100, is_active: true }).catch(() => ({ data: [] })),
      companyApi.list({ limit: 100 }).catch(() => ({ data: [] })),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);
    return {
      warehouses: whRes.data ?? [],
      branches: branchRes.data ?? [],
      companies: compRes.data ?? [],
      employees: empRes.data ?? [],
    };
  }, [typeFilter, statusFilter]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const data = await fetchData();
      setWarehouses(data.warehouses);
      setBranches(data.branches);
      setCompanies(data.companies);
      setEmployees(data.employees);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load warehouses.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  useEffect(() => {
    let active = true;
    fetchData()
      .then((data) => {
        if (!active) return;
        setWarehouses(data.warehouses);
        setBranches(data.branches);
        setCompanies(data.companies);
        setEmployees(data.employees);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load warehouses.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, EmployeeResponse>();
    for (const emp of employees) map.set(emp.id, emp);
    return map;
  }, [employees]);

  const branchMap = useMemo(() => {
    const map = new Map<string, BranchResponse>();
    for (const b of branches) map.set(b.id, b);
    return map;
  }, [branches]);

  const filteredWarehouses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return warehouses;
    return warehouses.filter(
      (wh) =>
        wh.name.toLowerCase().includes(q) ||
        wh.code.toLowerCase().includes(q) ||
        (wh.address ?? '').toLowerCase().includes(q) ||
        (wh.email ?? '').toLowerCase().includes(q) ||
        (wh.description ?? '').toLowerCase().includes(q)
    );
  }, [warehouses, search]);

  const stats = useMemo(() => {
    let active = 0;
    let mainOrBranch = 0;
    for (const wh of warehouses) {
      if (wh.is_active) active += 1;
      if (wh.warehouse_type === 'main' || wh.warehouse_type === 'branch') {
        mainOrBranch += 1;
      }
    }
    return {
      total: warehouses.length,
      active,
      mainOrBranch,
      specialized: warehouses.length - mainOrBranch,
    };
  }, [warehouses]);

  function openCreate() {
    setEditing(null);
    setName('');
    setWarehouseType('main');
    setBranchId('');
    setCompanyId(companies[0]?.id ?? '');
    setManagerId('');
    setPhone('');
    setEmail('');
    setAddress('');
    setDescription('');
    setIsActive(true);
    setFieldErrors({});
    setShowForm(true);
  }

  function openEdit(wh: WarehouseResponse) {
    setEditing(wh);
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
      if (editing) {
        await warehouseApi.update(editing.id, payload);
        toast.success('Warehouse updated', payload.name);
      } else {
        await warehouseApi.create(payload);
        toast.success('Warehouse created', payload.name);
      }
      setShowForm(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save warehouse.'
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
        selectedIds.map((id) => warehouseApi.remove(id))
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(
          'Warehouses deleted',
          `${succeeded} warehouse${succeeded > 1 ? 's' : ''} deleted.`
        );
      }
      if (failed > 0) {
        toast.error(
          'Some deletes failed',
          `${failed} warehouse${failed > 1 ? 's' : ''} could not be deleted.`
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
              const target = warehouses.find((w) => w.id === selectedIds[0]);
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

  const columns: DataTableColumn<WarehouseResponse>[] = [
    {
      key: 'warehouse',
      header: 'Warehouse',
      render: (wh) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
              {wh.code}
            </span>
            <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
              {wh.name}
            </span>
          </div>
          {(wh.address || wh.description) && (
            <div className="mt-0.5 max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
              {wh.address || wh.description}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (wh) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
            TYPE_BADGE[wh.warehouse_type]
          }`}
        >
          {wh.warehouse_type.replace('_', ' ')}
        </span>
      ),
    },
    {
      key: 'branch',
      header: 'Branch',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (wh) =>
        wh.branch_id ? (branchMap.get(wh.branch_id)?.name ?? wh.branch_id.slice(0, 8)) : '—',
    },
    {
      key: 'manager',
      header: 'Manager',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (wh) => {
        if (!wh.manager_id) return '—';
        const emp = employeeMap.get(wh.manager_id);
        return emp ? `${emp.first_name} ${emp.last_name}` : wh.manager_id.slice(0, 8);
      },
    },
    {
      key: 'contact',
      header: 'Contact',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (wh) => (
        <div>
          <div>{wh.phone ?? '—'}</div>
          {wh.email && (
            <div className="text-[11px] text-slate-400">{wh.email}</div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (wh) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            wh.is_active
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
          }`}
        >
          {wh.is_active ? 'Active' : 'Inactive'}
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
            Warehouses
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Manage main, branch, transit, cold storage, and virtual warehouses.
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
            + Add Warehouse
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Warehouses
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
            Main & Branch
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary dark:text-[#22D3EE]">
            {stats.mainOrBranch}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Transit / Cold / Virtual
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
            {stats.specialized}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by code, name, address, or email..."
          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />
        <div className="w-44">
          <Select
            ariaLabel="Filter by warehouse type"
            value={typeFilter}
            onChange={(val) => setTypeFilter(val as 'all' | WarehouseType)}
            options={[
              { value: 'all', label: 'All types' },
              ...TYPE_OPTIONS,
            ]}
          />
        </div>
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
        rows={filteredWarehouses}
        columns={columns}
        loading={loading}
        loadingText="Loading warehouses..."
        emptyText='No warehouses found. Click "+ Add Warehouse" to create one.'
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        onRowClick={openEdit}
        onReorder={(fromId, toId) =>
          setWarehouses((prev) => reorderList(prev, fromId, toId))
        }
      />

      {/* Create / Edit Warehouse Modal */}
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
                  {editing ? `Edit Warehouse (${editing.code})` : 'Add Warehouse'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Warehouse code is generated automatically when created.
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
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Warehouse'}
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
                  placeholder="e.g. Phnom Penh Main Warehouse"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Warehouse Type *
                </label>
                <Select
                  ariaLabel="Warehouse Type"
                  value={warehouseType}
                  onChange={(val) => setWarehouseType(val as WarehouseType)}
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
                  placeholder="Select branch (optional)"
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
                  placeholder="Select company (optional)"
                  options={[
                    { value: '', label: 'None' },
                    ...companies.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Warehouse Manager
                </label>
                <Select
                  ariaLabel="Warehouse Manager"
                  value={managerId}
                  onChange={setManagerId}
                  placeholder="Select manager (optional)"
                  options={[
                    { value: '', label: 'Unassigned' },
                    ...employees.map((emp) => ({
                      value: emp.id,
                      label: `${emp.first_name} ${emp.last_name}${emp.employee_code ? ` (${emp.employee_code})` : ''}`,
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
                  placeholder="warehouse@company.com"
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

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes about this warehouse..."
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
          </form>
        </div>
      )}
    </div>
  );
}


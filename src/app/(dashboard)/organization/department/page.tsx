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
  departmentApi,
  type DepartmentCreateRequest,
  type DepartmentResponse,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

export default function OrganizationDepartmentPage() {
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [acting, setActing] = useState(false);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<DepartmentResponse | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [managerId, setManagerId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [nameError, setNameError] = useState<string | undefined>(undefined);

  const fetchData = useCallback(async () => {
    const [deptRes, empRes] = await Promise.all([
      departmentApi.list({
        limit: 200,
        is_active:
          statusFilter === 'all' ? undefined : statusFilter === 'active',
      }),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
    ]);
    return {
      departments: deptRes.data ?? [],
      employees: empRes.data ?? [],
    };
  }, [statusFilter]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const data = await fetchData();
      setDepartments(data.departments);
      setEmployees(data.employees);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load departments.'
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
        setDepartments(data.departments);
        setEmployees(data.employees);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Unable to load departments.'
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

  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        (d.description ?? '').toLowerCase().includes(q)
    );
  }, [departments, search]);

  const stats = useMemo(() => {
    const active = departments.filter((d) => d.is_active).length;
    const withManager = departments.filter((d) => Boolean(d.manager_id)).length;
    return {
      total: departments.length,
      active,
      withManager,
    };
  }, [departments]);

  function openCreate() {
    setEditing(null);
    setName('');
    setDescription('');
    setManagerId('');
    setIsActive(true);
    setNameError(undefined);
    setShowForm(true);
  }

  function openEdit(dept: DepartmentResponse) {
    setEditing(dept);
    setName(dept.name);
    setDescription(dept.description ?? '');
    setManagerId(dept.manager_id ?? '');
    setIsActive(dept.is_active);
    setNameError(undefined);
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setNameError('Minimum 2 characters');
      return;
    }

    setSaving(true);
    const payload: DepartmentCreateRequest = {
      name: name.trim(),
      description: description.trim() || null,
      manager_id: managerId || null,
      is_active: isActive,
    };

    try {
      if (editing) {
        await departmentApi.update(editing.id, payload);
        toast.success('Department updated', payload.name);
      } else {
        await departmentApi.create(payload);
        toast.success('Department created', payload.name);
      }
      setShowForm(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save department.'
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
        selectedIds.map((id) => departmentApi.remove(id))
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(
          'Departments deleted',
          `${succeeded} department${succeeded > 1 ? 's' : ''} deleted.`
        );
      }
      if (failed > 0) {
        toast.error(
          'Some deletes failed',
          `${failed} department${failed > 1 ? 's' : ''} could not be deleted.`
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
              const target = departments.find((d) => d.id === selectedIds[0]);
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

  const columns: DataTableColumn<DepartmentResponse>[] = [
    {
      key: 'department',
      header: 'Department',
      render: (d) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
              {d.code}
            </span>
            <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
              {d.name}
            </span>
          </div>
          {d.description && (
            <div className="mt-0.5 max-w-md truncate text-xs text-slate-500 dark:text-slate-400">
              {d.description}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'manager',
      header: 'Department Manager',
      className: 'text-xs text-slate-600 dark:text-slate-300',
      render: (d) => {
        if (!d.manager_id) return '—';
        const emp = employeeMap.get(d.manager_id);
        return emp ? `${emp.first_name} ${emp.last_name}` : d.manager_id.slice(0, 8);
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            d.is_active
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
          }`}
        >
          {d.is_active ? 'Active' : 'Inactive'}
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
            Departments
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Organize teams into departments and assign department managers.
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
            + Add Department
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
            Total Departments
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
            With Manager
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary dark:text-[#22D3EE]">
            {stats.withManager}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by code, name, or description..."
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
        rows={filteredDepartments}
        columns={columns}
        loading={loading}
        loadingText="Loading departments..."
        emptyText='No departments found. Click "+ Add Department" to create one.'
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        onRowClick={openEdit}
        onReorder={(fromId, toId) =>
          setDepartments((prev) => reorderList(prev, fromId, toId))
        }
      />

      {/* Create / Edit Department Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowForm(false)}
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {editing ? `Edit Department (${editing.code})` : 'Add Department'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Department code is generated automatically when created.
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
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Department'}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    nameError
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Department Name *
                  {nameError && <span className="ml-1.5 font-normal">({nameError})</span>}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError(undefined);
                  }}
                  placeholder="e.g. Engineering"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Department Manager
                </label>
                <Select
                  ariaLabel="Department Manager"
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
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional description of department responsibilities..."
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Active department
                </label>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

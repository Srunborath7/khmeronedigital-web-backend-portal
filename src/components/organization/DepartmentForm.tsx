'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/Select';
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import {
  departmentApi,
  type DepartmentCreateRequest,
} from '@/services/organization';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

interface DepartmentFormProps {
  departmentId?: string;
}

export function DepartmentForm({ departmentId }: DepartmentFormProps) {
  const router = useRouter();
  const isEdit = Boolean(departmentId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [managerId, setManagerId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [nameError, setNameError] = useState<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      departmentId ? departmentApi.getById(departmentId) : Promise.resolve(null),
    ])
      .then(([empRes, deptRes]) => {
        if (!active) return;
        setEmployees(empRes.data ?? []);
        if (deptRes?.data) {
          const d = deptRes.data;
          setCode(d.code);
          setName(d.name);
          setDescription(d.description ?? '');
          setManagerId(d.manager_id ?? '');
          setIsActive(d.is_active);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof ApiError ? err.message : 'Unable to load department.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [departmentId]);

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
      if (departmentId) {
        await departmentApi.update(departmentId, payload);
        toast.success('Department updated', payload.name);
      } else {
        await departmentApi.create(payload);
        toast.success('Department created', payload.name);
      }
      router.push('/organization/department');
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save department.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!departmentId) return;
    setDeleting(true);
    try {
      await departmentApi.remove(departmentId);
      toast.success('Department deleted', name || 'Department removed.');
      router.push('/organization/department');
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete department.'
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
              href="/organization/department"
              className="transition hover:text-primary dark:hover:text-[#22D3EE]"
            >
              Department
            </Link>
            <span>/</span>
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {isEdit ? code || name || 'Edit Department' : 'New Department'}
            </span>
          </div>
          <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            {isEdit
              ? `Edit Department${code ? ` (${code})` : ''}`
              : 'Create New Department'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/organization/department"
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
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Department'}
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
                Manager
              </label>
              <Select
                ariaLabel="Department Manager"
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

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Department responsibilities..."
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
                Active department
              </label>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

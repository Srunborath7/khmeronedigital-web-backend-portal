'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { EmployeeForm } from '@/features/employee';
import {
  employeeApi,
  type EmployeeResponse,
  type EmployeeUpdateRequest,
} from '@/services/employee';
import { ApiError } from '@/types/api.types';

function EmployeeDetailContent() {
  const params = useParams<{ uuid: string }>();
  const router = useRouter();
  const employeeId = params.uuid;

  const [employee, setEmployee] = useState<EmployeeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    employeeApi
      .getById(employeeId)
      .then((res) => {
        if (active) setEmployee(res.data ?? null);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load employee.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [employeeId]);

  async function handleUpdate(payload: EmployeeUpdateRequest) {
    setSubmitting(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await employeeApi.update(employeeId, payload);
      if (res.data) setEmployee(res.data);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update employee.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      await employeeApi.remove(employeeId);
      router.push('/employee');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete employee.');
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
            <Link href="/employee" className="transition hover:text-primary dark:hover:text-[#22D3EE]">
              Employees
            </Link>
            <span>/</span>
            <span className="font-mono text-primary dark:text-[#22D3EE]">
              {employee?.employee_code ?? employeeId}
            </span>
          </div>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            {employee ? `${employee.first_name} ${employee.last_name}` : 'Employee Details'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {employee?.email ?? 'View and update employee profile.'}
          </p>
        </div>

        {employee && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="self-start rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
          >
            {deleting ? 'Deleting...' : 'Delete Employee'}
          </button>
        )}
      </div>

      {savedNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          Employee updated successfully.
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading employee...
        </div>
      ) : !employee ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error ?? 'Employee not found.'}
        </div>
      ) : (
        <EmployeeForm
          key={employee.id}
          mode="edit"
          initialData={employee}
          submitting={submitting}
          error={error}
          onSubmit={handleUpdate}
        />
      )}
    </div>
  );
}

export default function EmployeeDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading employee...
        </div>
      }
    >
      <EmployeeDetailContent />
    </Suspense>
  );
}

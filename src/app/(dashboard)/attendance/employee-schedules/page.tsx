'use client';

import { useCallback, useEffect, useState } from 'react';
import { EmployeeSchedulesTab } from '@/features/attendance/components/EmployeeSchedulesTab';
import {
  employeeWorkScheduleApi,
  workScheduleApi,
  type EmployeeWorkScheduleResponse,
  type WorkScheduleResponse,
} from '@/services/attendance';
import { employeeApi, type EmployeeResponse } from '@/services/employee';
import { ApiError } from '@/types/api.types';

export default function EmployeeSchedulesPage() {
  const [assignments, setAssignments] = useState<EmployeeWorkScheduleResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [schedules, setSchedules] = useState<WorkScheduleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    const [assignRes, empRes, schedRes] = await Promise.all([
      employeeWorkScheduleApi.list({ limit: 200 }),
      employeeApi.list({ limit: 200 }).catch(() => ({ data: [] })),
      workScheduleApi.list({ limit: 100 }).catch(() => ({ data: [] })),
    ]);
    return {
      assignments: assignRes.data ?? [],
      employees: empRes.data ?? [],
      schedules: schedRes.data ?? [],
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchData();
      setAssignments(data.assignments);
      setEmployees(data.employees);
      setSchedules(data.schedules);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load employee schedules.'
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
        setAssignments(data.assignments);
        setEmployees(data.employees);
        setSchedules(data.schedules);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load employee schedules.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchData]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Employee Schedules
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Assign work schedules to individual employees over effective date ranges.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <EmployeeSchedulesTab
        assignments={assignments}
        employees={employees}
        schedules={schedules}
        loading={loading}
        onRefresh={loadData}
      />
    </div>
  );
}

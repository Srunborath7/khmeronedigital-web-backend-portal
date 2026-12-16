'use client';

import { useCallback, useEffect, useState } from 'react';
import { WorkSchedulesTab } from '@/features/attendance/components/WorkSchedulesTab';
import { workScheduleApi, type WorkScheduleResponse } from '@/services/attendance';
import { ApiError } from '@/types/api.types';

export default function WorkSchedulesPage() {
  const [schedules, setSchedules] = useState<WorkScheduleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSchedules = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await workScheduleApi.list({ limit: 100 });
      setSchedules(res.data ?? []);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load work schedules.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    workScheduleApi
      .list({ limit: 100 })
      .then((res) => {
        if (!active) return;
        setSchedules(res.data ?? []);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load work schedules.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Work Schedules
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Configure shift hours, break duration, working days, and attendance grace rules.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <WorkSchedulesTab
        schedules={schedules}
        loading={loading}
        onRefresh={loadSchedules}
      />
    </div>
  );
}

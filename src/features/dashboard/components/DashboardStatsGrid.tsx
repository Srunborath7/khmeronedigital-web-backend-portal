import type { AuthAccountResponse } from '@/services/auth/type';
import type { AuthUser } from '@/types/auth.types';
import { formatDashboardDateTime } from '../hooks/useDashboardProfile';

interface DashboardStatsGridProps {
  profile: AuthAccountResponse | null;
  currentUser: AuthUser | null;
  roleLabel: string;
  permissionsCount: number;
  companyCode: string | null;
}

export function DashboardStatsGrid({
  profile,
  currentUser,
  roleLabel,
  permissionsCount,
  companyCode,
}: DashboardStatsGridProps) {
  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          Account Status
        </p>
        <div className="mt-2.5 flex items-center justify-between">
          <p className="text-xl font-semibold capitalize text-slate-900 dark:text-white">
            {profile?.status?.replace(/_/g, ' ') ?? 'Active'}
          </p>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
              profile?.is_verified !== false
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
            }`}
          >
            {profile?.is_verified !== false ? 'Verified' : 'Pending'}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
          {profile?.email ?? currentUser?.email ?? 'Authenticated account'}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          Role & Access
        </p>
        <div className="mt-2.5 flex items-baseline justify-between">
          <p className="text-xl font-semibold capitalize text-slate-900 dark:text-white">
            {roleLabel}
          </p>
          <span className="font-mono text-xs font-medium text-indigo-600 dark:text-indigo-400">
            {permissionsCount} perms
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
          Synced from JWT access claims
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          Workspace Tenant
        </p>
        <div className="mt-2.5 flex items-center justify-between">
          <p className="font-mono text-xl font-semibold text-slate-900 dark:text-white">
            {companyCode ?? 'Platform'}
          </p>
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
            Isolated
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
          Multi-tenant company scope
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          Last Sign-In
        </p>
        <p className="mt-2.5 text-lg font-semibold text-slate-900 dark:text-white">
          {formatDashboardDateTime(profile?.last_login_at)}
        </p>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
          Auto token refresh enabled
        </p>
      </div>
    </section>
  );
}

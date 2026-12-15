import type { AuthAccountResponse } from '@/services/auth/type';
import type { AuthUser } from '@/types/auth.types';
import { formatDashboardDateTime } from '../hooks/useDashboardProfile';

interface AccountSessionCardProps {
  profile: AuthAccountResponse | null;
  currentUser: AuthUser | null;
  companyCode: string | null;
}

export function AccountSessionCard({
  profile,
  currentUser,
  companyCode,
}: AccountSessionCardProps) {
  return (
    <section
      id="account"
      className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-4 dark:border-cyan-500/15 dark:bg-[#111C35]"
    >
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
        Account & Session
      </h2>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
        Live identity details from <code className="font-mono">/api/v1/auth/me</code>
      </p>

      <dl className="mt-5 space-y-3.5 text-xs">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 dark:border-zinc-800">
          <dt className="text-slate-500 dark:text-zinc-400">Email</dt>
          <dd className="truncate font-medium text-slate-900 dark:text-zinc-100">
            {profile?.email ?? currentUser?.email ?? '—'}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 dark:border-zinc-800">
          <dt className="text-slate-500 dark:text-zinc-400">Username</dt>
          <dd className="font-medium text-slate-900 dark:text-zinc-100">
            {profile?.username ?? '—'}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 dark:border-zinc-800">
          <dt className="text-slate-500 dark:text-zinc-400">Phone</dt>
          <dd className="font-medium text-slate-900 dark:text-zinc-100">
            {profile?.phone_number ?? '—'}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 dark:border-zinc-800">
          <dt className="text-slate-500 dark:text-zinc-400">Company Code</dt>
          <dd className="font-mono font-medium text-indigo-600 dark:text-indigo-400">
            {companyCode ?? '—'}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 dark:border-zinc-800">
          <dt className="text-slate-500 dark:text-zinc-400">Member Since</dt>
          <dd className="font-medium text-slate-900 dark:text-zinc-100">
            {formatDashboardDateTime(profile?.created_at)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-500 dark:text-zinc-400">Last Login</dt>
          <dd className="max-w-[160px] truncate font-mono text-[11px] text-slate-600 dark:text-zinc-400">
            {profile?.last_login_at ?? currentUser?.id ?? '—'}
          </dd>
        </div>
      </dl>
    </section>
  );
}

'use client';

import type { AccountRole, AccountStatus } from '@/services/auth/type';
import { useAdminUsers } from '../hooks/useAdminUsers';

const STATUS_BADGE: Record<AccountStatus, string> = {
  active:
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  inactive:
    'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400',
  suspended:
    'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  pending_verification:
    'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
};

const ROLE_OPTIONS: AccountRole[] = ['user', 'admin', 'super_admin'];
const STATUS_OPTIONS: AccountStatus[] = [
  'active',
  'inactive',
  'suspended',
  'pending_verification',
];

export function AdminUsersTab() {
  const {
    accounts,
    totalCount,
    roles,
    loading,
    error,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    updatingId,
    reload,
    changeRole,
    changeStatus,
  } = useAdminUsers();

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full max-w-sm">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by email, username, company code..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AccountStatus)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="all">All statuses ({totalCount})</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm dark:divide-zinc-800">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-zinc-950/60 dark:text-zinc-400">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Company</th>
                <th className="px-5 py-3.5">Account Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-zinc-400"
                  >
                    Loading admin users...
                  </td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-zinc-400"
                  >
                    No accounts found matching your filter.
                  </td>
                </tr>
              ) : (
                accounts.map((acc) => {
                  const isBusy = updatingId === acc.id;
                  const matchedRole = roles.find(
                    (r) => r.id === acc.role_id || r.name.toLowerCase() === acc.role
                  );

                  return (
                    <tr
                      key={acc.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-zinc-800/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/20">
                            {(acc.username || acc.email || 'U')
                              .slice(0, 2)
                              .toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-slate-900 dark:text-white">
                              {acc.username || acc.email?.split('@')[0] || 'Unnamed User'}
                            </div>
                            <div className="truncate text-xs text-slate-500 dark:text-zinc-400">
                              {acc.email ?? '—'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {acc.company_code ?? 'Platform'}
                        </span>
                      </td>

                      <td className="px-5 py-3.5">
                        <select
                          aria-label={`Role for ${acc.email ?? acc.id}`}
                          disabled={isBusy}
                          value={acc.role}
                          onChange={(e) => {
                            const nextRole = e.target.value as AccountRole;
                            const nextRoleObj = roles.find(
                              (r) => r.name.toLowerCase() === nextRole
                            );
                            changeRole(acc.id, nextRole, nextRoleObj?.id ?? acc.role_id);
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium capitalize text-slate-700 focus:border-indigo-500 focus:outline-none disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                        >
                          {ROLE_OPTIONS.map((roleOpt) => (
                            <option key={roleOpt} value={roleOpt}>
                              {roleOpt.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                        {matchedRole && (
                          <span className="ml-2 text-[11px] text-slate-400">
                            ({matchedRole.name})
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <select
                          aria-label={`Status for ${acc.email ?? acc.id}`}
                          disabled={isBusy}
                          value={acc.status}
                          onChange={(e) =>
                            changeStatus(acc.id, e.target.value as AccountStatus)
                          }
                          className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize focus:outline-none disabled:opacity-50 ${
                            STATUS_BADGE[acc.status]
                          }`}
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-5 py-3.5 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            acc.is_verified
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              acc.is_verified ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                          />
                          {acc.is_verified ? 'Verified' : 'Unverified'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

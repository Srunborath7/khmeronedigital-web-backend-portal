'use client';

import Link from 'next/link';
import { NavIcon } from '@/components/dashboard/DashboardIcons';
import { useAdminUsers, useRolesPermissions } from '@/features/setting';

export default function SettingPage() {
  const { totalCount, accounts, loading: usersLoading } = useAdminUsers();
  const { roles, permissions, loading: rolesLoading } = useRolesPermissions();

  const activeUsersCount = accounts.filter((a) => a.status === 'active').length;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Admin Users Card */}
      <Link
        href="/setting/admin-users"
        className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-indigo-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-indigo-500/40"
      >
        <div>
          <div className="flex items-start justify-between gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 transition group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/20">
              <NavIcon name="users" className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              {usersLoading ? 'Loading...' : `${activeUsersCount} active`}
            </span>
          </div>

          <h2 className="mt-5 text-lg font-semibold text-slate-900 dark:text-white">
            Admin Users
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-zinc-400">
            Browse workspace accounts, assign user/admin/super-admin roles, and manage
            verification or account status.
          </p>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs dark:border-zinc-800">
          <span className="font-mono text-slate-500 dark:text-zinc-400">
            {usersLoading ? '—' : `${totalCount} total accounts`}
          </span>
          <span className="font-semibold text-indigo-600 transition group-hover:translate-x-0.5 dark:text-indigo-400">
            Manage Users →
          </span>
        </div>
      </Link>

      {/* Roles & Permissions Card */}
      <Link
        href="/setting/roles-permissions"
        className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-indigo-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-indigo-500/40"
      >
        <div>
          <div className="flex items-start justify-between gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 transition group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/20">
              <NavIcon name="shield" className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
              {rolesLoading ? 'Loading...' : `${roles.length} roles`}
            </span>
          </div>

          <h2 className="mt-5 text-lg font-semibold text-slate-900 dark:text-white">
            Roles & Permissions
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-zinc-400">
            Create custom RBAC roles, define resource/action permissions, and toggle access
            policies in real time.
          </p>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs dark:border-zinc-800">
          <span className="font-mono text-slate-500 dark:text-zinc-400">
            {rolesLoading ? '—' : `${permissions.length} permissions defined`}
          </span>
          <span className="font-semibold text-indigo-600 transition group-hover:translate-x-0.5 dark:text-indigo-400">
            Configure RBAC →
          </span>
        </div>
      </Link>
    </div>
  );
}

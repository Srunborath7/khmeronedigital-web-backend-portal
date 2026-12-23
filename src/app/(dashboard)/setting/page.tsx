'use client';

import Link from 'next/link';
import { NavIcon } from '@/components/dashboard/DashboardIcons';
import { useAdminUsers, useRolesPermissions } from '@/features/setting';

export default function SettingPage() {
  const { totalCount, accounts, loading: usersLoading } = useAdminUsers();
  const { roles, permissions, loading: rolesLoading } = useRolesPermissions();

  const activeUsersCount = accounts.filter((a) => a.status === 'active').length;

  return (
    <div className="grid gap-6 md:grid-cols-3">
      {/* Admin Users Card */}
      <Link
        href="/setting/admin-users"
        className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-[#06B6D4]/60 hover:shadow-md dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-[#22D3EE]/50"
      >
        <div>
          <div className="flex items-start justify-between gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20 transition group-hover:bg-primary group-hover:text-white dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
              <NavIcon name="users" className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              {usersLoading ? (
                <span className="inline-block h-3 w-12 animate-pulse rounded bg-emerald-200/80 align-middle dark:bg-emerald-400/20" />
              ) : (
                `${activeUsersCount} active`
              )}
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
        className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-[#06B6D4]/60 hover:shadow-md dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-[#22D3EE]/50"
      >
        <div>
          <div className="flex items-start justify-between gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20 transition group-hover:bg-primary group-hover:text-white dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
              <NavIcon name="shield" className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
              {rolesLoading ? (
                <span className="inline-block h-3 w-12 animate-pulse rounded bg-indigo-200/80 align-middle dark:bg-indigo-400/20" />
              ) : (
                `${roles.length} roles`
              )}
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

      {/* System Settings Card */}
      <Link
        href="/setting/system"
        className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-[#06B6D4]/60 hover:shadow-md dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-[#22D3EE]/50"
      >
        <div>
          <div className="flex items-start justify-between gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20 transition group-hover:bg-primary group-hover:text-white dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
              <NavIcon name="settings" className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-xs font-medium text-cyan-700 dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
              Preferences
            </span>
          </div>

          <h2 className="mt-5 text-lg font-semibold text-slate-900 dark:text-white">
            System Settings
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-zinc-400">
            Configure theme mode, display language, sidebar behavior, navigation tabs, and
            session environment info.
          </p>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs dark:border-zinc-800">
          <span className="font-mono text-slate-500 dark:text-zinc-400">
            Theme · Language · Tabs
          </span>
          <span className="font-semibold text-indigo-600 transition group-hover:translate-x-0.5 dark:text-indigo-400">
            Open System →
          </span>
        </div>
      </Link>
    </div>
  );
}

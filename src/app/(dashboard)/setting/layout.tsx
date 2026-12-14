'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NavIcon } from '@/components/dashboard/DashboardIcons';

const SETTING_TABS = [
  {
    href: '/setting',
    label: 'Overview',
    icon: 'settings' as const,
  },
  {
    href: '/setting/admin-users',
    label: 'Admin Users',
    icon: 'users' as const,
  },
  {
    href: '/setting/roles-permissions',
    label: 'Roles & Permissions',
    icon: 'shield' as const,
  },
];

export default function SettingLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Polished Settings Header & Sub-nav */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400 dark:text-zinc-500">
              <Link
                href="/dashboard"
                className="transition hover:text-indigo-600 dark:hover:text-indigo-400"
              >
                Dashboard
              </Link>
              <span>/</span>
              <span className="text-slate-600 dark:text-zinc-300">Settings</span>
              {pathname !== '/setting' && (
                <>
                  <span>/</span>
                  <span className="text-indigo-600 dark:text-indigo-400">
                    {SETTING_TABS.find((t) => t.href === pathname)?.label ?? ''}
                  </span>
                </>
              )}
            </div>

            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Workspace & Security Settings
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Control admin user accounts, role assignments, and fine-grained RBAC permissions.
            </p>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-zinc-800 dark:bg-zinc-950">
            {SETTING_TABS.map((tab) => {
              const active = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-white text-indigo-600 shadow-xs dark:bg-zinc-800 dark:text-indigo-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  <NavIcon name={tab.icon} className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {children}
    </div>
  );
}

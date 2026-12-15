'use client';

import { Suspense, type ReactNode } from 'react';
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

function SettingHeader() {
  const pathname = usePathname();

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
      <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400 dark:text-slate-400">
            <Link
              href="/dashboard"
              className="transition hover:text-[#2563EB] dark:hover:text-[#22D3EE]"
            >
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-slate-600 dark:text-slate-300">Settings</span>
            {pathname !== '/setting' && (
              <>
                <span>/</span>
                <span className="text-[#2563EB] dark:text-[#22D3EE]">
                  {SETTING_TABS.find((t) => t.href === pathname)?.label ?? ''}
                </span>
              </>
            )}
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-[#F1F5F9]">
            Workspace & Security Settings
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Control admin user accounts, role assignments, and fine-grained RBAC permissions.
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-white/[0.08] dark:bg-[#080F1F]">
          {SETTING_TABS.map((tab) => {
            const active =
              pathname === tab.href ||
              (tab.href !== '/setting' && pathname.startsWith(`${tab.href}/`));
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-[#2563EB] shadow-xs dark:bg-[#111C35] dark:text-[#22D3EE]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#F1F5F9]'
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
  );
}

export default function SettingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Suspense fallback={<div className="h-24 rounded-2xl bg-white/50 dark:bg-[#111C35]/50" />}>
        <SettingHeader />
      </Suspense>
      {children}
    </div>
  );
}

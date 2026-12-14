'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { NAV_ITEMS } from '@/libs/navigation';
import { NavIcon } from '@/components/dashboard/DashboardIcons';

export function WorkspaceModulesHub() {
  const [moduleFilter, setModuleFilter] = useState<'all' | 'active' | 'coming_soon'>('all');

  const featureModules = useMemo(() => {
    const items = NAV_ITEMS.filter((item) => item.id !== 'dashboard');
    if (moduleFilter === 'all') return items;
    return items.filter((item) => item.status === moduleFilter);
  }, [moduleFilter]);

  return (
    <section
      id="modules"
      className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-8 dark:border-cyan-500/15 dark:bg-[#111C35]"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Workspace Modules
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Ready-to-connect feature slots configured in{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-zinc-800">
              src/libs/navigation.ts
            </code>
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-950">
          {(['all', 'active', 'coming_soon'] as const).map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setModuleFilter(filter)}
              className={`rounded-lg px-2.5 py-1 capitalize transition ${
                moduleFilter === filter
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {filter === 'coming_soon' ? 'Upcoming' : filter}
            </button>
          ))}
        </div>
      </div>

      {featureModules.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-zinc-300">
            No modules match this filter yet.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Switch a module&apos;s status to <code className="font-mono">active</code> in{' '}
            <code className="font-mono">navigation.ts</code> when its page is ready.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {featureModules.map((mod) => {
            const isUpcoming = mod.status === 'coming_soon';
            return (
              <Link
                key={mod.id}
                href={mod.href}
                className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 text-left transition hover:border-indigo-300 hover:bg-white hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-indigo-500/40 dark:hover:bg-zinc-950"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 transition group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/20">
                      <NavIcon name={mod.icon} className="h-4 w-4" />
                    </span>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        isUpcoming
                          ? 'bg-slate-200/70 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      }`}
                    >
                      {isUpcoming ? 'Coming Soon' : 'Active'}
                    </span>
                  </div>

                  <h3 className="mt-3.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {mod.label}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
                    {mod.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 pt-3 text-[11px] dark:border-zinc-800/80">
                  <span className="font-mono text-slate-400 dark:text-zinc-500">
                    {mod.requiredPermission ?? 'workspace:access'}
                  </span>
                  <span className="font-medium text-indigo-600 transition group-hover:translate-x-0.5 dark:text-indigo-400">
                    {isUpcoming ? 'View status →' : 'Open →'}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

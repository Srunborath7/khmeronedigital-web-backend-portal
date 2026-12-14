'use client';

import Link from 'next/link';
import type { NavIconKey } from '@/libs/navigation';
import { NavIcon } from '@/components/dashboard/DashboardIcons';

interface ComingSoonProps {
  /** Menu name, e.g. "Team & Users" */
  title: string;
  /** Parent section name, e.g. "Workspace Modules" */
  section?: string;
  /** Optional short description of the upcoming feature. */
  description?: string;
  /** Optional icon key matching the sidebar navigation. */
  icon?: NavIconKey;
  /** Optional permission codename required for this module. */
  requiredPermission?: string;
}

/** Placeholder for a menu entry whose page has not been built yet. */
export default function ComingSoon({
  title,
  section,
  description,
  icon = 'settings',
  requiredPermission,
}: ComingSoonProps) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-14">
      <div className="relative w-full overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-sm sm:p-12 dark:border-zinc-800 dark:bg-zinc-900">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-indigo-50/70 to-transparent dark:from-indigo-500/10"
        />

        <div className="relative z-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600/10 text-indigo-600 ring-1 ring-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-300">
            <NavIcon name={icon} className="h-6 w-6" />
          </div>

          <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Coming Soon
          </div>

          {section && (
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              {section}
            </p>
          )}

          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>

          <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-slate-500 dark:text-zinc-400">
            {description ??
              'This module is currently in progress and will be available as soon as its service is connected.'}
          </p>

          {requiredPermission && (
            <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-1.5 text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
              <span>Required permission:</span>
              <code className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                {requiredPermission}
              </code>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
            >
              Back to Dashboard
            </Link>
            <Link
              href="/setting"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Go to Settings
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

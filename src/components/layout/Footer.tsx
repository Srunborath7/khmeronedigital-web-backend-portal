'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';

interface FooterProps {
  brandName: string;
  brandInitial?: string;
  companyCode?: string | null;
}

export function Footer({ brandName, brandInitial, companyCode }: FooterProps) {
  const year = new Date().getFullYear();
  const initial = brandInitial || brandName.trim()[0]?.toUpperCase() || 'K';
  const isMac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent),
    () => true
  );
  const modKey = isMac ? '⌘' : 'Ctrl+';

  return (
    <footer className="border-t border-slate-200/80 bg-white/80 px-4 py-4 text-xs text-slate-500 backdrop-blur-md sm:px-6 lg:px-8 dark:border-white/[0.08] dark:bg-[#080F1F]/90 dark:text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Brand, Copyright & Status */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary text-[11px] font-semibold text-white">
            {initial}
          </span>
          <span className="font-semibold text-slate-800 dark:text-[#F1F5F9]">
            {brandName}
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span>© {year}</span>

          {companyCode && (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 dark:border-white/[0.08] dark:bg-[#111C35] dark:text-[#22D3EE]">
              {companyCode}
            </span>
          )}

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            System Online
          </span>
        </div>

        {/* Navigation & Shortcut Hints */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <nav className="flex items-center gap-4 font-medium">
            <Link
              href="/dashboard"
              className="transition hover:text-primary dark:hover:text-[#22D3EE]"
            >
              Dashboard
            </Link>
            <Link
              href="/employee"
              className="transition hover:text-primary dark:hover:text-[#22D3EE]"
            >
              Employees
            </Link>
            <Link
              href="/organization/company"
              className="transition hover:text-primary dark:hover:text-[#22D3EE]"
            >
              Company
            </Link>
            <Link
              href="/setting"
              className="transition hover:text-primary dark:hover:text-[#22D3EE]"
            >
              Settings
            </Link>
          </nav>

          <div className="hidden items-center gap-2 border-l border-slate-200 pl-4 text-[11px] text-slate-400 md:flex dark:border-white/[0.08]">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:border-white/[0.1] dark:bg-[#111C35] dark:text-slate-300">
                {modKey}K
              </kbd>
              Search
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:border-white/[0.1] dark:bg-[#111C35] dark:text-slate-300">
                {modKey}B
              </kbd>
              Sidebar
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

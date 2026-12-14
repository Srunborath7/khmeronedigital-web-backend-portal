'use client';

import { useState } from 'react';
import Link from 'next/link';

interface DashboardHeroProps {
  displayName: string;
  roleLabel: string;
  companyCode: string | null;
}

export function DashboardHero({
  displayName,
  roleLabel,
  companyCode,
}: DashboardHeroProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  async function handleCopyCompanyCode() {
    if (!companyCode || typeof navigator === 'undefined') return;
    try {
      await navigator.clipboard.writeText(companyCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <section className="relative overflow-hidden rounded-2xl bg-slate-950 p-6 text-white shadow-xl shadow-slate-200/60 sm:p-8 dark:border dark:border-zinc-800 dark:shadow-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.35),transparent_50%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.16),transparent_50%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:40px_40px]"
      />

      <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Session Active
            </span>
            <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 text-xs font-medium capitalize text-indigo-200">
              {roleLabel}
            </span>
            {companyCode && (
              <button
                type="button"
                onClick={handleCopyCompanyCode}
                className="rounded-full border border-slate-700 bg-slate-900/90 px-2.5 py-0.5 font-mono text-xs text-slate-200 transition hover:border-indigo-400/50 hover:text-white"
              >
                {copiedCode ? 'Copied!' : `Company: ${companyCode}`}
              </button>
            )}
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Welcome back, {displayName}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
            Manage your organization workspace, monitor authentication health, and launch
            connected modules as new services come online.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="#modules"
            className="inline-flex items-center justify-center rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-400"
          >
            Explore Modules
          </Link>
          <Link
            href="#account"
            className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            Account Details
          </Link>
        </div>
      </div>
    </section>
  );
}

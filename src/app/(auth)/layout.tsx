import type { ReactNode } from 'react';
import Link from 'next/link';

const HIGHLIGHTS = [
  {
    title: 'Multi-Company Workspaces',
    description: 'Isolated tenant environments provisioned with verified company codes.',
  },
  {
    title: 'Role-Based Access Control',
    description: 'Fine-grained JWT permissions synced directly with your admin roles.',
  },
  {
    title: 'Session & Audit Security',
    description: 'Automatic token rotation, login history tracking, and lockout protection.',
  },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-slate-50 font-sans lg:grid-cols-12 dark:bg-zinc-950">
      {/* Left Enterprise Brand Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:col-span-5 lg:flex xl:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(99,102,241,0.28),transparent_50%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.18),transparent_50%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:48px_48px]"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 font-semibold text-white shadow-lg shadow-indigo-500/30">
              K
            </span>
            <div>
              <span className="block text-base font-semibold tracking-tight text-white">
                KhmerOneDigital
              </span>
              <span className="block text-xs text-slate-400">Admin Control Portal</span>
            </div>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Auth v1
          </span>
        </div>

        <div className="relative z-10 my-auto space-y-8 py-12">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
              Enterprise Administration
            </p>
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-white xl:text-4xl">
              Manage your organization with confidence.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-slate-300">
              Unified authentication, workspace onboarding, and permission management for
              KhmerOneDigital operations.
            </p>
          </div>

          <ul className="space-y-4">
            {HIGHLIGHTS.map((item) => (
              <li
                key={item.title}
                className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-xs"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                      clipRule="evenodd"
                    />
                  </svg>
                </span>
                <div>
                  <h2 className="text-sm font-medium text-white">{item.title}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-6 text-xs text-slate-400">
          <span>KhmerOneDigital Platform</span>
          <span>Secured with JWT &amp; OTP</span>
        </div>
      </aside>

      {/* Right Form Container */}
      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        {/* Mobile Brand Header */}
        <div className="mb-8 flex items-center gap-2.5 lg:hidden">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 font-semibold text-white shadow-md shadow-indigo-600/25">
            K
          </span>
          <div>
            <span className="block text-sm font-semibold text-slate-900 dark:text-white">
              KhmerOneDigital
            </span>
            <span className="block text-xs text-slate-500 dark:text-zinc-400">
              Admin Control Portal
            </span>
          </div>
        </div>

        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}

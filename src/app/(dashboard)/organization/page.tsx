import Link from 'next/link';
import { NavIcon } from '@/components/dashboard/DashboardIcons';

const ORG_MODULES = [
  {
    title: 'Company',
    description: 'Manage tenant identity, company code, and organization profile.',
    href: '/organization/company',
    icon: 'building' as const,
  },
  {
    title: 'Department',
    description: 'Organize teams into departments and reporting structures.',
    href: '/organization/department',
    icon: 'sitemap' as const,
  },
  {
    title: 'Branch',
    description: 'Configure office branches, addresses, and regional locations.',
    href: '/organization/branch',
    icon: 'map-pin' as const,
  },
  {
    title: 'Warehouse',
    description: 'Configure office warehouses, addresses, and regional locations.',
    href: '/organization/warehouse',
    icon: 'warehouse' as const,
  },
  {
    title: 'Company Chart',
    description: 'Visualize reporting hierarchy from CEO and Managers to team members.',
    href: '/organization/chart',
    icon: 'sitemap' as const,
  },
];

export default function OrganizationPage() {
  return (
    <div className="w-full space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Organization
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Manage your company profile, departments, and branch locations.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {ORG_MODULES.map((mod) => (
          <Link
            key={mod.href}
            href={mod.href}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-primary/50 hover:shadow-md dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-[#22D3EE]/50"
          >
            <div>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20 transition group-hover:bg-primary group-hover:text-white dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
                <NavIcon name={mod.icon} className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {mod.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {mod.description}
              </p>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-3 text-xs font-semibold text-primary dark:border-white/[0.08] dark:text-[#22D3EE]">
              Open {mod.title} →
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

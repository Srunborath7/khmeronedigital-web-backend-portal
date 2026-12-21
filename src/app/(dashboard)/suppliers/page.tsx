import Link from 'next/link';
import { NavIcon } from '@/components/dashboard/DashboardIcons';

const SUPPLIER_MODULES = [
  {
    title: 'Suppliers',
    description:
      'Manage vendors, supplier contacts, tax IDs, and supplier status.',
    href: '/suppliers/list',
    icon: 'truck' as const,
  },
  {
    title: 'Settings (Supplier Types)',
    description:
      'Configure supplier classifications such as Manufacturer, Wholesaler, and Distributor.',
    href: '/suppliers/settings',
    icon: 'settings' as const,
  },
];

export default function SuppliersPage() {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Suppliers
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Manage vendors, supplier contacts, and supplier type settings.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {SUPPLIER_MODULES.map((mod) => (
          <Link
            key={mod.title}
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

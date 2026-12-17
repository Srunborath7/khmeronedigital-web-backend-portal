import Link from 'next/link';
import { NavIcon } from '@/components/dashboard/DashboardIcons';

const ATTENDANCE_SETTINGS_MODULES = [
  {
    title: 'Work Schedules',
    description:
      'Configure shift start/end times, break durations, working days, and late grace rules.',
    href: '/attendance/work-schedules',
    icon: 'activity' as const,
  },
  {
    title: 'Employee Schedules',
    description:
      'Assign custom work schedules to individual employees over effective date ranges.',
    href: '/attendance/employee-schedules',
    icon: 'users' as const,
  },
  {
    title: 'Holidays',
    description:
      'Configure public, company, and regional holiday calendars for attendance evaluation.',
    href: '/attendance/holidays',
    icon: 'clock' as const,
  },
  {
    title: 'Leave Types',
    description:
      'Configure leave types, annual day allowances, paid status, and attachment rules.',
    href: '/attendance/leave-types',
    icon: 'clock' as const,
  },
  {
    title: 'Check-in Locations',
    description:
      'Configure office GPS geofences and allowed coordinates for check-ins.',
    href: '/attendance/locations',
    icon: 'building' as const,
    soon: true,
  },
];

export default function AttendanceSettingsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Attendance Settings
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configure work schedules, employee shift assignments, holidays, and check-in rules.
          </p>
        </div>

        <Link
          href="/attendance"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
        >
          ← Back to Attendance
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {ATTENDANCE_SETTINGS_MODULES.map((mod) => (
          <Link
            key={mod.href}
            href={mod.href}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-primary/50 hover:shadow-md dark:border-cyan-500/15 dark:bg-[#111C35] dark:hover:border-[#22D3EE]/50"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20 transition group-hover:bg-primary group-hover:text-white dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
                  <NavIcon name={mod.icon} className="h-5 w-5" />
                </span>
                {mod.soon && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-white/[0.06] dark:text-slate-400">
                    Soon
                  </span>
                )}
              </div>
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

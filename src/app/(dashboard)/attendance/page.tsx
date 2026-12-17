import Link from 'next/link';
import { NavIcon } from '@/components/dashboard/DashboardIcons';

const ATTENDANCE_MODULES = [
  {
    title: 'My Attendance',
    description:
      'Clock in and out for your own employee account and view your attendance history.',
    href: '/attendance/my-attendance',
    icon: 'clock' as const,
  },
  {
    title: 'Attendance Logs',
    description:
      'Record daily check-ins and check-outs, track worked hours, and review attendance status.',
    href: '/attendance/logs',
    icon: 'clock' as const,
  },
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
      'Configure public, company, and regional holiday calendars for attendance rules.',
    href: '/attendance/holidays',
    icon: 'clock' as const,
  },
  {
    title: 'Events',
    description:
      'Schedule company meetings, trainings, and team events with custom event types.',
    href: '/attendance/events',
    icon: 'activity' as const,
  },
];

export default function AttendancePage() {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Attendance
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Manage daily attendance logs, work schedules, and employee shift assignments.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {ATTENDANCE_MODULES.map((mod) => (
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

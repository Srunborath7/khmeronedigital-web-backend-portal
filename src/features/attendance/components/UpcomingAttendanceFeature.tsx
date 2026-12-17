import Link from 'next/link';

interface UpcomingAttendanceFeatureProps {
  title: string;
  description: string;
  highlights: string[];
}

export function UpcomingAttendanceFeature({
  title,
  description,
  highlights,
}: UpcomingAttendanceFeatureProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              {title}
            </h1>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
              Coming Soon
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>

        <Link
          href="/attendance"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
        >
          ← Back to Attendance
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
          Planned Capabilities
        </h2>
        <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
          {highlights.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary dark:bg-[#22D3EE]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

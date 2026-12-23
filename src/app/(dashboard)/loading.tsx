export default function DashboardLoading() {
  return (
    <div className="w-full space-y-5">
      {/* Header Skeleton */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="space-y-2">
          <div className="h-6 w-48 animate-pulse rounded-lg bg-slate-200/80 dark:bg-white/[0.08]" />
          <div className="h-3.5 w-72 max-w-full animate-pulse rounded-md bg-slate-200/60 dark:bg-white/[0.05]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-24 animate-pulse rounded-xl bg-slate-200/70 dark:bg-white/[0.07]" />
          <div className="h-9 w-32 animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/[0.08]" />
        </div>
      </div>

      {/* KPI Strip Skeleton */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
          >
            <div className="h-3 w-24 animate-pulse rounded bg-slate-200/70 dark:bg-white/[0.07]" />
            <div className="mt-3 h-7 w-14 animate-pulse rounded-md bg-slate-200/80 dark:bg-white/[0.08]" />
          </div>
        ))}
      </div>

      {/* Filter & Content Skeleton */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="flex flex-wrap gap-2.5 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
          <div className="h-9 w-64 animate-pulse rounded-xl bg-slate-200/70 dark:bg-white/[0.07]" />
          <div className="h-9 w-40 animate-pulse rounded-xl bg-slate-200/60 dark:bg-white/[0.06]" />
          <div className="h-9 w-40 animate-pulse rounded-xl bg-slate-200/60 dark:bg-white/[0.06]" />
        </div>
        <div className="mt-4 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-12 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.05]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

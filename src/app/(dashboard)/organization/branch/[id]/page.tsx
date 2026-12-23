import { Suspense } from 'react';
import { BranchForm } from '@/components/organization/BranchForm';

async function BranchEditContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BranchForm branchId={id} />;
}

export default function EditBranchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.06]" />
          <div className="h-44 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.06]" />
        </div>
      }
    >
      <BranchEditContent params={params} />
    </Suspense>
  );
}

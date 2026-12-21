import { Suspense } from 'react';
import { SupplierForm } from '@/components/inventory/SupplierForm';

async function EditSupplierContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SupplierForm supplierId={id} />;
}

export default function EditSupplierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200/80 bg-white py-16 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading supplier...
        </div>
      }
    >
      <EditSupplierContent params={params} />
    </Suspense>
  );
}

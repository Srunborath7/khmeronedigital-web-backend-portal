import { Suspense } from 'react';
import { StockForm } from '@/components/inventory/StockForm';

async function EditStockContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StockForm stockId={id} />;
}

export default function EditStockPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200/80 bg-white py-16 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading stock...
        </div>
      }
    >
      <EditStockContent params={params} />
    </Suspense>
  );
}

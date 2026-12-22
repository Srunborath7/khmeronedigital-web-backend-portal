import { Suspense } from 'react';
import { ProductDetailView } from '@/components/inventory/ProductDetailView';

async function ProductViewContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductDetailView productId={id} />;
}

export default function ProductViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200/80 bg-white py-16 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading product details...
        </div>
      }
    >
      <ProductViewContent params={params} />
    </Suspense>
  );
}


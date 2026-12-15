import { Suspense, type ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/DashboardShell';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F1F5F9] dark:bg-[#080F1F]" />
      }
    >
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}

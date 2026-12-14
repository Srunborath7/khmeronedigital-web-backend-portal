'use client';

import {
  AccountSessionCard,
  DashboardHero,
  DashboardStatsGrid,
  WorkspaceModulesHub,
  useDashboardProfile,
} from '@/features/dashboard';

export default function DashboardPage() {
  const {
    profile,
    currentUser,
    displayName,
    companyCode,
    roleLabel,
    permissionsCount,
  } = useDashboardProfile();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <DashboardHero
        displayName={displayName}
        roleLabel={roleLabel}
        companyCode={companyCode}
      />

      <DashboardStatsGrid
        profile={profile}
        currentUser={currentUser}
        roleLabel={roleLabel}
        permissionsCount={permissionsCount}
        companyCode={companyCode}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <WorkspaceModulesHub />
        <AccountSessionCard
          profile={profile}
          currentUser={currentUser}
          companyCode={companyCode}
        />
      </div>
    </div>
  );
}

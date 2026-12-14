'use client';

import { useEffect, useState } from 'react';
import { authApi } from '@/services/auth';
import type { AuthAccountResponse } from '@/services/auth/type';
import { useAppStore } from '@/stores/useAppStore';

export function formatDashboardDateTime(value: string | null | undefined): string {
  if (!value) return 'Just now';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function useDashboardProfile() {
  const { currentUser } = useAppStore();
  const [profile, setProfile] = useState<AuthAccountResponse | null>(null);

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch(() => {
        // DashboardShell handles 401/session expiry
      });
    return () => {
      active = false;
    };
  }, []);

  const displayName =
    profile?.username ||
    currentUser?.name ||
    profile?.email?.split('@')[0] ||
    currentUser?.email?.split('@')[0] ||
    'Workspace Admin';

  const companyCode = profile?.company_code ?? currentUser?.CompanyCode ?? null;
  const roleLabel = (profile?.role ?? currentUser?.role ?? 'member').replace(/_/g, ' ');
  const permissionsCount = currentUser?.permissions?.length ?? 0;

  return {
    profile,
    currentUser,
    displayName,
    companyCode,
    roleLabel,
    permissionsCount,
  };
}

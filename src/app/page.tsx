'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  decodeJwt,
  getAccessToken,
  getRefreshToken,
  isExpired,
} from '@/libs/session';
import { refreshAccessToken } from '@/services/http';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function routeUser() {
      const token = getAccessToken();
      const payload = token ? decodeJwt(token) : null;
      if (token && payload && !isExpired(payload)) {
        router.replace('/dashboard');
        return;
      }

      if (getRefreshToken()) {
        const refreshed = await refreshAccessToken();
        if (!active) return;
        if (refreshed) {
          router.replace('/dashboard');
          return;
        }
      }

      router.replace('/login');
    }

    routeUser();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-zinc-950">
      <div className="flex items-center gap-3 text-sm font-medium text-slate-500 dark:text-zinc-400">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
        Redirecting to KhmerOneDigital...
      </div>
    </div>
  );
}

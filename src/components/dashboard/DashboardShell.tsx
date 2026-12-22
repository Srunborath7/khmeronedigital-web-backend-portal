'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { authApi } from '@/services/auth';
import { companyApi } from '@/services/organization';
import { refreshAccessToken } from '@/services/http';
import {
  clearSession,
  decodeJwt,
  getAccessToken,
  getRefreshToken,
  getTenantCode,
  SESSION_ENDED_EVENT,
  setTenantCode,
  userFromToken,
} from '@/libs/session';
import { ROUTE_LABELS } from '@/libs/navigation';
import { readStoredTheme } from '@/libs/theme';
import { useAppStore } from '@/stores/useAppStore';
import { Footer, Header, Sidebar } from '@/components/layout';

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    currentUser,
    setCurrentUser,
    tabs,
    openTab,
    closeTab,
    restoreTabs,
    clearTabs,
    theme,
    setTheme,
  } = useAppStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  // Global Cmd/Ctrl+B shortcut for sidebar collapse
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarCollapsed(!useAppStore.getState().sidebarCollapsed);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [setSidebarCollapsed]);

  // Initialize theme and sidebar collapsed preference from localStorage on mount
  useEffect(() => {
    setTheme(readStoredTheme());
    try {
      if (localStorage.getItem('fp_sidebar_collapsed') === '1') {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, [setTheme, setSidebarCollapsed]);

  // Hydrate auth session and enrich from /api/v1/auth/me + company profile
  useEffect(() => {
    let active = true;

    const handleSessionEnded = () => {
      setCurrentUser(null);
      clearTabs();
      router.replace('/login');
    };

    window.addEventListener(SESSION_ENDED_EVENT, handleSessionEnded);

    async function hydrate() {
      let token = getAccessToken();
      let tokenUser = token ? userFromToken(token) : null;

      if (!tokenUser && getRefreshToken()) {
        const refreshed = await refreshAccessToken();
        if (!active) return;
        if (refreshed) {
          token = refreshed;
          tokenUser = userFromToken(refreshed);
        }
      }

      if (!tokenUser) {
        clearSession();
        router.replace('/login');
        return;
      }

      const cachedTenant = getTenantCode();
      setCurrentUser({
        ...tokenUser,
        CompanyCode: cachedTenant ?? null,
      });

      try {
        const me = await authApi.me();
        if (!active) return;
        const resolvedCode = me.company_code ?? cachedTenant ?? null;
        if (me.company_code) {
          setTenantCode(me.company_code);
        }
        const companyRes = resolvedCode
          ? await companyApi.getById(resolvedCode).catch(() => null)
          : null;
        if (!active) return;
        setCurrentUser({
          ...tokenUser,
          id: me.id,
          email: me.email ?? tokenUser.email,
          name: me.username || tokenUser.name || me.email?.split('@')[0] || 'Workspace User',
          role: me.role || tokenUser.role,
          permissions: me.permissions ?? tokenUser.permissions,
          CompanyCode: resolvedCode,
          CompanyName: companyRes?.data?.name ?? null,
        });
      } catch {
        // httpRequest handles 401 refresh and emits SESSION_ENDED_EVENT if invalid
      }
    }

    hydrate();

    // Keep session alive while tab is held open by refreshing before access token expires
    const keepAliveTimer = setInterval(() => {
      const token = getAccessToken();
      const payload = token ? decodeJwt(token) : null;
      const fiveMinutesMs = 5 * 60 * 1000;
      if (!payload?.exp || payload.exp * 1000 <= Date.now() + fiveMinutesMs) {
        if (getRefreshToken()) {
          refreshAccessToken().catch(() => undefined);
        }
      }
    }, 4 * 60 * 1000);

    return () => {
      active = false;
      clearInterval(keepAliveTimer);
      window.removeEventListener(SESSION_ENDED_EVENT, handleSessionEnded);
    };
  }, [router, setCurrentUser, clearTabs]);

  // Restore & track navigation tabs
  useEffect(() => {
    restoreTabs();
  }, [restoreTabs]);

  useEffect(() => {
    const label = ROUTE_LABELS[pathname];
    if (label) {
      openTab({ href: pathname, label });
    }
  }, [pathname, openTab]);

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const refreshToken = getRefreshToken();
      if (refreshToken) {
        await authApi.logout({ refresh_token: refreshToken }).catch(() => undefined);
      }
    } finally {
      clearSession();
      clearTabs();
      setCurrentUser(null);
      router.replace('/login');
      router.refresh();
    }
  }

  const brandName = currentUser?.CompanyName || 'KhmerOneDigital';
  const brandInitial = brandName.trim()[0]?.toUpperCase() || 'K';

  useEffect(() => {
    const routeLabel = ROUTE_LABELS[pathname];
    const nextTitle = routeLabel ? `${routeLabel} · ${brandName}` : brandName;
    const applyTitle = () => {
      if (document.title !== nextTitle) {
        document.title = nextTitle;
      }
    };

    applyTitle();
    const observer = new MutationObserver(applyTitle);
    observer.observe(document.head, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [brandName, pathname]);
  const displayName =
    currentUser?.name || currentUser?.email?.split('@')[0] || 'Admin User';
  const initials =
    displayName
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'KD';
  const roleLabel = currentUser?.role?.replace(/_/g, ' ') || 'Member';

  return (
    <div className="flex h-screen overflow-hidden bg-[#F1F5F9] font-sans text-[#080F1F] dark:bg-[#080F1F] dark:text-[#F1F5F9]">
      <Sidebar
        brandName={brandName}
        brandInitial={brandInitial}
        companyCode={currentUser?.CompanyCode}
        displayName={displayName}
        role={roleLabel}
        initials={initials}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        <Header
          companyCode={currentUser?.CompanyCode}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          theme={theme}
          onSelectTheme={setTheme}
          tabs={tabs}
          onCloseTab={closeTab}
          isSigningOut={isSigningOut}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>

        <Footer
          brandName={brandName}
          brandInitial={brandInitial}
          companyCode={currentUser?.CompanyCode}
        />
      </div>
    </div>
  );
}

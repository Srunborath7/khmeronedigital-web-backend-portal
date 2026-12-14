'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { authApi } from '@/services/auth';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  getTenantCode,
  SESSION_ENDED_EVENT,
  setTenantCode,
  userFromToken,
} from '@/libs/session';
import { NAV_ITEMS, NAV_SECTIONS, ROUTE_LABELS } from '@/libs/navigation';
import { readStoredTheme, type Theme } from '@/libs/theme';
import { useAppStore } from '@/stores/useAppStore';
import {
  CloseIcon,
  CollapseIcon,
  LogoutIcon,
  MenuIcon,
  NavIcon,
  SunMoonIcon,
} from './DashboardIcons';

const THEME_OPTIONS: Array<{ value: Theme; label: string }> = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

interface SearchablePage {
  id: string;
  label: string;
  href: string;
  description: string;
  icon: (typeof NAV_ITEMS)[number]['icon'];
  status: 'active' | 'coming_soon';
}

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
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({
    settings: true,
  });
  const [pageQuery, setPageQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);

  function toggleMenu(id: string) {
    setExpandedMenus((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const searchablePages = useMemo<SearchablePage[]>(() => {
    const pages: SearchablePage[] = [];
    for (const item of NAV_ITEMS) {
      pages.push({
        id: item.id,
        label: item.label,
        href: item.href,
        description: item.description,
        icon: item.icon,
        status: item.status,
      });
      if (item.children) {
        for (const child of item.children) {
          pages.push({
            id: child.id,
            label: `${item.label} › ${child.label}`,
            href: child.href,
            description: `Go to ${child.label}`,
            icon: child.icon,
            status: 'active',
          });
        }
      }
    }
    return pages;
  }, []);

  const filteredPages = useMemo(() => {
    const q = pageQuery.trim().toLowerCase();
    if (!q) return searchablePages.filter((p) => p.status === 'active');
    return searchablePages.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.href.toLowerCase().includes(q)
    );
  }, [pageQuery, searchablePages]);

  // Close dropdowns on outside click & handle Cmd/Ctrl+K shortcut
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeDropdownOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setThemeDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Initialize theme from localStorage on mount
  useEffect(() => {
    setTheme(readStoredTheme());
  }, [setTheme]);

  // Hydrate auth session and enrich from /api/v1/auth/me
  useEffect(() => {
    let active = true;

    const handleSessionEnded = () => {
      setCurrentUser(null);
      clearTabs();
      router.replace('/login');
    };

    window.addEventListener(SESSION_ENDED_EVENT, handleSessionEnded);

    async function hydrate() {
      const token = getAccessToken();
      const tokenUser = token ? userFromToken(token) : null;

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
        if (me.company_code) {
          setTenantCode(me.company_code);
        }
        setCurrentUser({
          ...tokenUser,
          id: me.id,
          email: me.email ?? tokenUser.email,
          name: me.username || tokenUser.name || me.email?.split('@')[0] || 'Workspace User',
          role: me.role || tokenUser.role,
          CompanyCode: me.company_code ?? cachedTenant ?? null,
        });
      } catch {
        // httpRequest handles 401 refresh and emits SESSION_ENDED_EVENT if invalid
      }
    }

    hydrate();
    return () => {
      active = false;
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

  const displayName =
    currentUser?.name || currentUser?.email?.split('@')[0] || 'Admin User';
  const initials = displayName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'KD';

  const sidebarContent = (
    <div className="relative flex h-full flex-col bg-slate-950 text-slate-200">
      {/* Desktop Edge Collapse/Expand Button */}
      <button
        type="button"
        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="absolute -right-3 top-5 z-20 hidden h-6 w-6 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-300 shadow-md transition hover:border-indigo-500 hover:bg-indigo-600 hover:text-white lg:flex"
      >
        <CollapseIcon collapsed={sidebarCollapsed} className="h-3.5 w-3.5" />
      </button>

      {/* Brand Header */}
      <div
        className={`flex h-16 items-center border-b border-slate-800/80 ${
          sidebarCollapsed ? 'justify-center px-2' : 'px-4'
        }`}
      >
        <Link
          href="/dashboard"
          className="flex items-center gap-3 overflow-hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500 font-semibold text-white shadow-md shadow-indigo-500/30">
            K
          </span>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-tight text-white">
                KhmerOneDigital
              </span>
              <span className="block truncate text-[11px] text-slate-400">
                {currentUser?.CompanyCode
                  ? `Tenant · ${currentUser.CompanyCode}`
                  : 'Admin Portal'}
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* Navigation Sections */}
      <nav
        className={`flex-1 space-y-5 py-5 ${
          sidebarCollapsed ? 'overflow-visible px-2' : 'overflow-y-auto px-3'
        }`}
      >
        {NAV_SECTIONS.map((section) => {
          const items = NAV_ITEMS.filter((item) => item.section === section.key);
          if (items.length === 0) return null;

          return (
            <div key={section.key} className="space-y-1.5">
              {!sidebarCollapsed ? (
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {section.title}
                </p>
              ) : (
                <div className="mx-auto my-1 h-px w-6 bg-slate-800/80" />
              )}
              <div className="space-y-1">
                {items.map((item) => {
                  const hasChildren = Boolean(item.children?.length);
                  const isChildActive =
                    item.children?.some(
                      (c) => pathname === c.href || pathname.startsWith(`${c.href}/`)
                    ) ?? false;
                  const isActive =
                    item.status === 'active' &&
                    (pathname === item.href ||
                      pathname.startsWith(`${item.href}/`) ||
                      isChildActive);
                  const isExpanded =
                    expandedMenus[item.id] ?? (isActive || isChildActive);

                  return (
                    <div key={item.id} className="group/nav relative space-y-1">
                      <div className="flex items-center gap-1">
                        <Link
                          href={item.href}
                          onClick={() => setMobileMenuOpen(false)}
                          title={sidebarCollapsed ? item.label : undefined}
                          className={`group flex items-center rounded-xl text-sm font-medium transition ${
                            sidebarCollapsed
                              ? 'mx-auto h-10 w-10 justify-center p-0'
                              : 'flex-1 justify-between px-3 py-2.5'
                          } ${
                            isActive
                              ? 'bg-indigo-500/15 text-white ring-1 ring-inset ring-indigo-500/30'
                              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-3 overflow-hidden">
                            <NavIcon
                              name={item.icon}
                              className={`h-4 w-4 shrink-0 ${
                                isActive
                                  ? 'text-indigo-400'
                                  : 'text-slate-400 group-hover:text-slate-200'
                              }`}
                            />
                            {!sidebarCollapsed && (
                              <span className="truncate">{item.label}</span>
                            )}
                          </span>
                          {!sidebarCollapsed && item.badge && (
                            <span className="ml-2 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                              {item.badge}
                            </span>
                          )}
                        </Link>

                        {!sidebarCollapsed && hasChildren && (
                          <button
                            type="button"
                            onClick={() => toggleMenu(item.id)}
                            aria-label={`Toggle ${item.label} submenu`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-900 hover:text-white"
                          >
                            <svg
                              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                                isExpanded ? 'rotate-90' : ''
                              }`}
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={2}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="m9 18 6-6-6-6" />
                            </svg>
                          </button>
                        )}
                      </div>

                      {/* Collapsed Hover Flyout for Child Links */}
                      {sidebarCollapsed && hasChildren && (
                        <div className="invisible absolute left-full top-0 z-40 ml-2 w-48 translate-x-1 rounded-xl border border-slate-800 bg-slate-950 p-1.5 opacity-0 shadow-xl transition-all duration-150 group-hover/nav:visible group-hover/nav:translate-x-0 group-hover/nav:opacity-100">
                          <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            {item.label}
                          </p>
                          {item.children!.map((child) => {
                            const childActive =
                              pathname === child.href ||
                              pathname.startsWith(`${child.href}/`);
                            return (
                              <Link
                                key={child.id}
                                href={child.href}
                                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                                  childActive
                                    ? 'bg-indigo-500/20 text-indigo-300'
                                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                                }`}
                              >
                                <NavIcon name={child.icon} className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{child.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}

                      {!sidebarCollapsed && hasChildren && isExpanded && (
                        <div className="ml-4 space-y-1 border-l border-slate-800 pl-3">
                          {item.children!.map((child) => {
                            const childActive =
                              pathname === child.href ||
                              pathname.startsWith(`${child.href}/`);
                            return (
                              <Link
                                key={child.id}
                                href={child.href}
                                onClick={() => setMobileMenuOpen(false)}
                                className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                                  childActive
                                    ? 'bg-indigo-500/20 text-indigo-300'
                                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                                }`}
                              >
                                <NavIcon
                                  name={child.icon}
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    childActive
                                      ? 'text-indigo-400'
                                      : 'text-slate-500 group-hover:text-slate-300'
                                  }`}
                                />
                                <span className="truncate">{child.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom User Card */}
      <div className="border-t border-slate-800/80 p-3">
        <div
          className={`flex items-center rounded-xl bg-slate-900/80 ${
            sidebarCollapsed ? 'mx-auto h-10 w-10 justify-center p-0' : 'gap-3 p-2.5'
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-xs font-semibold text-indigo-300 ring-1 ring-indigo-500/30">
            {initials}
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{displayName}</p>
              <p className="truncate text-[11px] capitalize text-slate-400">
                {currentUser?.role?.replace(/_/g, ' ') || 'Member'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-200/80 transition-all duration-200 lg:block dark:border-zinc-800 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/85">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 lg:hidden dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              >
                <MenuIcon />
              </button>

              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {ROUTE_LABELS[pathname] ?? 'Portal'}
                  </h2>
                  {currentUser?.CompanyCode && (
                    <span className="hidden rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-indigo-700 sm:inline-flex dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
                      {currentUser.CompanyCode}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Navbar Page Search */}
              <div ref={searchRef} className="relative hidden sm:block">
                <div className="relative flex items-center">
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={pageQuery}
                    onFocus={() => setSearchOpen(true)}
                    onChange={(e) => {
                      setPageQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && filteredPages.length > 0) {
                        e.preventDefault();
                        router.push(filteredPages[0].href);
                        setSearchOpen(false);
                        setPageQuery('');
                      }
                    }}
                    placeholder="Search pages..."
                    className="h-9 w-48 rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-11 text-xs text-slate-800 placeholder:text-slate-400 transition focus:w-64 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:placeholder:text-zinc-500 dark:focus:bg-zinc-950"
                  />
                  <kbd className="pointer-events-none absolute right-2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
                    ⌘K
                  </kbd>
                </div>

                {searchOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
                    <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      {pageQuery.trim() ? 'Matching Pages' : 'Quick Navigation'}
                    </p>
                    {filteredPages.length === 0 ? (
                      <p className="px-3 py-4 text-center text-xs text-slate-500 dark:text-zinc-400">
                        No pages found.
                      </p>
                    ) : (
                      <div className="max-h-64 space-y-0.5 overflow-y-auto">
                        {filteredPages.map((page) => (
                          <Link
                            key={page.id}
                            href={page.href}
                            onClick={() => {
                              setSearchOpen(false);
                              setPageQuery('');
                            }}
                            className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition hover:bg-slate-100 dark:hover:bg-zinc-800"
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <NavIcon
                                name={page.icon}
                                className="h-3.5 w-3.5 shrink-0 text-indigo-500"
                              />
                              <span className="truncate font-medium text-slate-800 dark:text-zinc-200">
                                {page.label}
                              </span>
                            </span>
                            {page.status === 'coming_soon' && (
                              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
                                Soon
                              </span>
                            )}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Theme Dropdown */}
              <div ref={themeRef} className="relative">
                <button
                  type="button"
                  onClick={() => setThemeDropdownOpen((v) => !v)}
                  aria-expanded={themeDropdownOpen}
                  aria-haspopup="menu"
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <SunMoonIcon className="h-3.5 w-3.5" />
                  <span className="hidden capitalize sm:inline">{theme}</span>
                  <svg
                    className={`h-3 w-3 text-slate-400 transition-transform ${
                      themeDropdownOpen ? 'rotate-180' : ''
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>

                {themeDropdownOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-50 mt-2 w-36 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    {THEME_OPTIONS.map((opt) => {
                      const active = theme === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setTheme(opt.value);
                            setThemeDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                            active
                              ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300'
                              : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active && <span className="text-[11px]">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                disabled={isSigningOut}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
              >
                <LogoutIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {isSigningOut ? 'Signing out...' : 'Sign out'}
                </span>
              </button>
            </div>
          </div>

          {/* Open Tabs Strip */}
          {tabs.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 px-4 py-1.5 sm:px-6 lg:px-8 dark:border-zinc-800/80">
              {tabs.map((tab) => {
                const active = pathname === tab.href;
                return (
                  <div
                    key={tab.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                        : 'text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <Link href={tab.href} className="whitespace-nowrap">
                      {tab.label}
                    </Link>
                    {tabs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => closeTab(tab.href)}
                        aria-label={`Close ${tab.label} tab`}
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      >
                        <CloseIcon />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

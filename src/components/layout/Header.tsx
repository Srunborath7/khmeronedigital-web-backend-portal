'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { NAV_ITEMS, ROUTE_LABELS } from '@/libs/navigation';
import { useTranslation } from '@/libs/i18n/text';
import { canAccessPermission } from '@/libs/permissions';
import { useAppStore } from '@/stores/useAppStore';
import type { Theme } from '@/libs/theme';
import type { NavTab } from '@/stores/useAppStore';
import {
  CloseIcon,
  LogoutIcon,
  MenuIcon,
  NavIcon,
  SidebarToggleIcon,
  SunMoonIcon,
} from '@/components/dashboard/DashboardIcons';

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

interface HeaderProps {
  companyCode: string | null | undefined;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  theme: Theme;
  onSelectTheme: (theme: Theme) => void;
  tabs: NavTab[];
  onCloseTab: (href: string) => void;
  isSigningOut: boolean;
  onSignOut: () => void;
}

export function Header({
  companyCode,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileMenu,
  theme,
  onSelectTheme,
  tabs,
  onCloseTab,
  isSigningOut,
  onSignOut,
}: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale } = useTranslation();
  const currentUser = useAppStore((s) => s.currentUser);

  const [pageQuery, setPageQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  const isMac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent),
    () => true
  );
  const shortcutLabel = isMac ? '⌘K' : 'Ctrl+K';

  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);

  const searchablePages = useMemo<SearchablePage[]>(() => {
    const pages: SearchablePage[] = [];
    for (const item of NAV_ITEMS) {
      if (!canAccessPermission(currentUser, item.requiredPermission)) continue;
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
          if (!canAccessPermission(currentUser, child.requiredPermission)) continue;
          pages.push({
            id: child.id,
            label: `${item.label} › ${child.label}`,
            href: child.href,
            description: `Go to ${child.label}`,
            icon: child.icon,
            status: child.status ?? 'active',
          });
        }
      }
    }
    return pages;
  }, [currentUser]);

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

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeDropdownOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangDropdownOpen(false);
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
        setLangDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#080F1F]/85">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 lg:hidden dark:border-white/[0.08] dark:bg-[#111C35] dark:text-slate-300"
          >
            <MenuIcon />
          </button>

          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarCollapsed ? 'Expand sidebar (⌘B)' : 'Collapse sidebar (⌘B)'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 shadow-xs transition hover:border-primary/40 hover:text-primary lg:inline-flex dark:border-white/[0.08] dark:bg-[#111C35] dark:text-slate-300 dark:hover:border-[#22D3EE]/40 dark:hover:text-[#22D3EE]"
          >
            <SidebarToggleIcon collapsed={sidebarCollapsed} className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              {ROUTE_LABELS[pathname] ?? 'Portal'}
            </h2>
            {companyCode && (
              <span className="hidden items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-primary sm:inline-flex dark:border-[#22D3EE]/25 dark:bg-[#06B6D4]/10 dark:text-[#22D3EE]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE]" />
                {companyCode}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Page Search */}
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
                className={`h-9 w-48 rounded-xl border border-slate-200 bg-slate-50 pl-8 text-xs text-slate-800 placeholder:text-slate-400 transition focus:w-64 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#111C35] dark:text-[#F1F5F9] dark:placeholder:text-slate-400 dark:focus:border-[#22D3EE]/50 dark:focus:bg-[#111C35] ${
                  isMac ? 'pr-11' : 'pr-16'
                }`}
              />
              <kbd className="pointer-events-none absolute right-2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-400">
                {shortcutLabel}
              </kbd>
            </div>

            {searchOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
                <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                  {pageQuery.trim() ? 'Matching Pages' : 'Quick Navigation'}
                </p>
                {filteredPages.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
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
                        className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <NavIcon
                            name={page.icon}
                            className="h-3.5 w-3.5 shrink-0 text-primary dark:text-[#22D3EE]"
                          />
                          <span className="truncate font-medium text-slate-800 dark:text-[#F1F5F9]">
                            {page.label}
                          </span>
                        </span>
                        {page.status === 'coming_soon' && (
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500 dark:bg-white/10 dark:text-slate-300">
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
          {/* Language Switcher */}
          <div ref={langRef} className="relative">
            <button
              type="button"
              onClick={() => setLangDropdownOpen((v) => !v)}
              aria-expanded={langDropdownOpen}
              aria-haspopup="menu"
              title="Change language"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#111C35] dark:text-[#F1F5F9] dark:hover:border-[#22D3EE]/40"
            >
              <svg
                aria-hidden="true"
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 8 6 6" />
                <path d="m4 14 6-6 2-3" />
                <path d="M2 5h12" />
                <path d="M7 2h1" />
                <path d="m22 22-5-10-5 10" />
                <path d="M14 18h6" />
              </svg>
              <span className="hidden sm:inline">
                {locale === 'km' ? 'ខ្មែរ' : 'EN'}
              </span>
            </button>

            {langDropdownOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-50 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]"
              >
                {[
                  { value: 'en' as const, label: 'English (EN)' },
                  { value: 'km' as const, label: 'ភាសាខ្មែរ (KM)' },
                ].map((opt) => {
                  const active = locale === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setLocale(opt.value);
                        setLangDropdownOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                        active
                          ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-[#22D3EE]'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.06]'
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

          <div ref={themeRef} className="relative">
            <button
              type="button"
              onClick={() => setThemeDropdownOpen((v) => !v)}
              aria-expanded={themeDropdownOpen}
              aria-haspopup="menu"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#111C35] dark:text-[#F1F5F9] dark:hover:border-[#22D3EE]/40"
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
                className="absolute right-0 top-full z-50 mt-2 w-36 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]"
              >
                {THEME_OPTIONS.map((opt) => {
                  const active = theme === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectTheme(opt.value);
                        setThemeDropdownOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                        active
                          ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-[#22D3EE]'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.06]'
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
            onClick={onSignOut}
            disabled={isSigningOut}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 dark:border-white/[0.08] dark:bg-[#111C35] dark:text-[#F1F5F9] dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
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
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 px-4 py-1.5 sm:px-6 lg:px-8 dark:border-white/[0.06]">
          {tabs.map((tab) => {
            const active = pathname === tab.href;
            return (
              <div
                key={tab.href}
                className={`group inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-primary/10 text-primary ring-1 ring-inset ring-primary/20 dark:bg-[#111C35] dark:text-[#22D3EE] dark:ring-[#22D3EE]/25'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-[#111C35]/70 dark:hover:text-[#F1F5F9]'
                }`}
              >
                <Link href={tab.href} className="whitespace-nowrap">
                  {tab.label}
                </Link>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onCloseTab(tab.href)}
                    aria-label={`Close ${tab.label} tab`}
                    className={`rounded p-0.5 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white ${
                      active ? 'opacity-100' : 'opacity-60 group-hover:opacity-100'
                    }`}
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
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS, NAV_SECTIONS } from '@/libs/navigation';
import {
  BRANDING_UPDATED_EVENT,
  readStoredBranding,
  readStoredSystemName,
} from '@/libs/branding';
import { useTranslation } from '@/libs/i18n/text';
import { canAccessPermission } from '@/libs/permissions';
import { useAppStore } from '@/stores/useAppStore';
import { NavIcon } from '@/components/dashboard/DashboardIcons';

interface SidebarProps {
  brandName: string;
  brandInitial: string;
  companyCode: string | null | undefined;
  displayName: string;
  role: string;
  initials: string;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  brandName,
  brandInitial,
  companyCode,
  displayName,
  role,
  initials,
  collapsed,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const currentUser = useAppStore((s) => s.currentUser);
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({});
  const [logoUrl, setLogoUrl] = useState('');
  const [logoError, setLogoError] = useState(false);
  const [customSystemName, setCustomSystemName] = useState('');

  useEffect(() => {
    const syncBranding = () => {
      const b = readStoredBranding();
      setLogoUrl(b.logoUrl.trim());
      setLogoError(false);
      setCustomSystemName(readStoredSystemName());
    };
    syncBranding();
    window.addEventListener(BRANDING_UPDATED_EVENT, syncBranding);
    window.addEventListener('storage', syncBranding);
    return () => {
      window.removeEventListener(BRANDING_UPDATED_EVENT, syncBranding);
      window.removeEventListener('storage', syncBranding);
    };
  }, []);

  const displayBrandName = customSystemName || brandName;
  const navRef = useRef<HTMLElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const [showThumb, setShowThumb] = useState(false);
  const [thumbHeight, setThumbHeight] = useState(48);

  const updateScrollbar = useCallback(() => {
    const el = navRef.current;
    if (!el || collapsed) {
      setShowThumb(false);
      return;
    }
    const { scrollTop, scrollHeight, clientHeight } = el;
    const scrollable = scrollHeight - clientHeight;
    if (scrollable <= 2 || clientHeight <= 0) {
      setShowThumb(false);
      return;
    }
    const nextHeight = Math.max(
      32,
      Math.min(72, (clientHeight / scrollHeight) * clientHeight)
    );
    const maxTop = Math.max(0, clientHeight - nextHeight - 8);
    const top = 4 + (scrollTop / scrollable) * maxTop;
    setShowThumb(true);
    setThumbHeight((prev) => (Math.abs(prev - nextHeight) > 0.5 ? nextHeight : prev));
    if (thumbRef.current) {
      thumbRef.current.style.transform = `translateY(${top}px)`;
    }
  }, [collapsed]);

  const handleNavScroll = useCallback(() => {
    const el = navRef.current;
    const thumb = thumbRef.current;
    if (!el || !thumb) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const scrollable = scrollHeight - clientHeight;
    if (scrollable <= 0) return;
    const maxTop = Math.max(0, clientHeight - thumbHeight - 8);
    const top = 4 + (scrollTop / scrollable) * maxTop;
    thumb.style.transform = `translateY(${top}px)`;
  }, [thumbHeight]);

  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    updateScrollbar();
    const observer = new ResizeObserver(updateScrollbar);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateScrollbar, expandedMenus, pathname, mobileOpen]);

  useEffect(() => {
    const el = navRef.current;
    if (!el || collapsed) return;

    const handleWheel = (e: WheelEvent) => {
      if (el.scrollHeight <= el.clientHeight) return;
      e.preventDefault();
      const multiplier = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      el.scrollTop += e.deltaY * multiplier * 0.45;
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [collapsed]);

  function toggleMenu(id: string) {
    setExpandedMenus((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const sidebarContent = (
    <div className="relative flex h-full flex-col bg-white text-slate-900 dark:bg-[#080F1F] dark:text-[#F1F5F9]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(circle_at_top_left,rgba(37,99,235,0.08),transparent_65%),radial-gradient(circle_at_top_right,rgba(6,182,212,0.06),transparent_65%)] dark:bg-[radial-gradient(circle_at_top_left,rgba(37,99,235,0.22),transparent_65%),radial-gradient(circle_at_top_right,rgba(34,211,238,0.14),transparent_65%)]"
      />

      {/* Brand Header */}
      <div
        className={`relative z-10 flex h-16 shrink-0 items-center border-b border-slate-200/80 dark:border-white/[0.08] ${
          collapsed ? 'justify-center px-2' : 'px-4'
        }`}
      >
        <Link
          href="/dashboard"
          className="flex items-center gap-3 overflow-hidden"
          onClick={onCloseMobile}
        >
          {logoUrl && !logoError ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={logoUrl}
              alt={displayBrandName}
              onError={() => setLogoError(true)}
              className="h-9 w-9 shrink-0 rounded-xl border border-slate-200/80 bg-white object-contain p-0.5 shadow-sm dark:border-white/10"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary font-semibold text-white shadow-lg shadow-primary/25">
              {brandInitial}
            </span>
          )}
          {!collapsed && (
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
                {displayBrandName}
              </span>
              <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                {companyCode ? `Tenant · ${companyCode}` : 'Admin Portal'}
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* Navigation Sections */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <nav
          ref={navRef}
          onScroll={handleNavScroll}
          className={`min-h-0 flex-1 space-y-5 py-5 ${
            collapsed
              ? 'overflow-visible px-2'
              : 'overflow-y-auto overscroll-contain px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
          }`}
        >
        {NAV_SECTIONS.map((section) => {
          const items = NAV_ITEMS.filter(
            (item) =>
              item.section === section.key &&
              canAccessPermission(currentUser, item.requiredPermission)
          );
          if (items.length === 0) return null;

          return (
            <div key={section.key} className="space-y-1.5">
              {!collapsed ? (
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {t(`section.${section.key}`, section.title)}
                </p>
              ) : (
                <div className="mx-auto my-1 h-px w-6 bg-slate-200 dark:bg-slate-800/80" />
              )}
              <div className="space-y-1">
                {items.map((item) => {
                  const visibleChildren =
                    item.children?.filter((c) =>
                      canAccessPermission(currentUser, c.requiredPermission)
                    ) ?? [];
                  const hasChildren = visibleChildren.length > 0;
                  const isChildActive = visibleChildren.some(
                    (c) => pathname === c.href || pathname.startsWith(`${c.href}/`)
                  );
                  const isActive =
                    item.status === 'active' &&
                    (hasChildren
                      ? pathname === item.href || isChildActive
                      : pathname === item.href || pathname.startsWith(`${item.href}/`));
                  const isExpanded =
                    expandedMenus[item.id] ?? (isActive || isChildActive);

                  return (
                    <div key={item.id} className="group/nav relative space-y-1">
                      <div className="relative flex items-center gap-1">
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute -left-2 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary dark:bg-[#22D3EE]"
                          />
                        )}
                        <Link
                          href={item.href}
                          onClick={onCloseMobile}
                          title={collapsed ? t(`nav.${item.id}`, item.label) : undefined}
                          className={`group flex items-center rounded-xl text-sm font-medium transition ${
                            collapsed
                              ? 'mx-auto h-10 w-10 justify-center p-0'
                              : 'flex-1 justify-between px-3 py-2.5'
                          } ${
                            isActive
                              ? 'bg-primary/10 text-primary ring-1 ring-inset ring-primary/20 dark:bg-primary/20 dark:text-[#F1F5F9] dark:ring-[#22D3EE]/35'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#111C35]/80 dark:hover:text-[#F1F5F9]'
                          }`}
                        >
                          <span className="flex items-center gap-3 overflow-hidden">
                            <NavIcon
                              name={item.icon}
                              className={`h-4 w-4 shrink-0 ${
                                isActive
                                  ? 'text-primary dark:text-[#22D3EE]'
                                  : 'text-slate-400 group-hover:text-primary dark:group-hover:text-[#22D3EE]'
                              }`}
                            />
                            {!collapsed && (
                              <span className="truncate">
                                {t(`nav.${item.id}`, item.label)}
                              </span>
                            )}
                          </span>
                          {!collapsed && item.badge && (
                            <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              {item.badge === 'Soon' ? t('badge.soon', 'Soon') : item.badge}
                            </span>
                          )}
                        </Link>

                        {!collapsed && hasChildren && (
                          <button
                            type="button"
                            onClick={() => toggleMenu(item.id)}
                            aria-label={`Toggle ${item.label} submenu`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-900 dark:hover:text-white"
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

                      {/* Collapsed Hover Tooltip */}
                      {collapsed && !hasChildren && (
                        <div className="pointer-events-none invisible absolute left-full top-1/2 z-40 ml-2.5 flex -translate-y-1/2 translate-x-1 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 opacity-0 shadow-xl transition-all duration-150 group-hover/nav:visible group-hover/nav:translate-x-0 group-hover/nav:opacity-100 dark:border-cyan-500/20 dark:bg-[#111C35] dark:text-[#F1F5F9]">
                          <span>{t(`nav.${item.id}`, item.label)}</span>
                          {item.badge && (
                            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                              {item.badge === 'Soon' ? t('badge.soon', 'Soon') : item.badge}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Collapsed Hover Flyout for Child Links */}
                      {collapsed && hasChildren && (
                        <div className="invisible absolute left-full top-0 z-40 ml-2 w-48 translate-x-1 rounded-xl border border-slate-200 bg-white p-1.5 opacity-0 shadow-xl transition-all duration-150 group-hover/nav:visible group-hover/nav:translate-x-0 group-hover/nav:opacity-100 dark:border-cyan-500/20 dark:bg-[#111C35]">
                          <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {t(`nav.${item.id}`, item.label)}
                          </p>
                          {visibleChildren.map((child) => {
                            const isInventoryProductView =
                              pathname.startsWith('/inventory/products/') &&
                              pathname.endsWith('/view');
                            const matchesChild =
                              pathname === child.href ||
                              pathname.startsWith(`${child.href}/`);
                            const hasMoreSpecificSibling = visibleChildren.some(
                              (other) =>
                                other.id !== child.id &&
                                other.href.length > child.href.length &&
                                (pathname === other.href ||
                                  pathname.startsWith(`${other.href}/`))
                            );
                            const childActive =
                              child.id === 'inventory-overview' && isInventoryProductView
                                ? true
                                : child.id === 'inventory-products' && isInventoryProductView
                                  ? false
                                  : matchesChild && !hasMoreSpecificSibling;
                            return (
                              <Link
                                key={child.id}
                                href={child.href}
                                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                                  childActive
                                    ? 'bg-primary/10 text-primary dark:bg-[#2563EB]/25 dark:text-[#22D3EE]'
                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#080F1F] dark:hover:text-[#F1F5F9]'
                                }`}
                              >
                                <NavIcon name={child.icon} className="h-3.5 w-3.5 shrink-0" />
                                <span className="flex-1 truncate">
                                  {t(`nav.${child.id}`, child.label)}
                                </span>
                                {child.badge && (
                                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-500 dark:bg-white/[0.06] dark:text-slate-400">
                                    {child.badge === 'Soon' ? t('badge.soon', 'Soon') : child.badge}
                                  </span>
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      )}

                      {!collapsed && hasChildren && isExpanded && (
                        <div className="ml-4 space-y-1 border-l border-slate-200 pl-3 dark:border-slate-800">
                          {visibleChildren.map((child) => {
                            const isInventoryProductView =
                              pathname.startsWith('/inventory/products/') &&
                              pathname.endsWith('/view');
                            const matchesChild =
                              pathname === child.href ||
                              pathname.startsWith(`${child.href}/`);
                            const hasMoreSpecificSibling = visibleChildren.some(
                              (other) =>
                                other.id !== child.id &&
                                other.href.length > child.href.length &&
                                (pathname === other.href ||
                                  pathname.startsWith(`${other.href}/`))
                            );
                            const childActive =
                              child.id === 'inventory-overview' && isInventoryProductView
                                ? true
                                : child.id === 'inventory-products' && isInventoryProductView
                                  ? false
                                  : matchesChild && !hasMoreSpecificSibling;
                            return (
                              <Link
                                key={child.id}
                                href={child.href}
                                onClick={onCloseMobile}
                                className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                                  childActive
                                    ? 'bg-primary/10 text-primary dark:bg-[#2563EB]/20 dark:text-[#22D3EE]'
                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#111C35]/80 dark:hover:text-[#F1F5F9]'
                                }`}
                              >
                                <NavIcon
                                  name={child.icon}
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    childActive
                                      ? 'text-primary dark:text-[#22D3EE]'
                                      : 'text-slate-400 group-hover:text-primary dark:text-slate-500 dark:group-hover:text-[#22D3EE]'
                                  }`}
                                />
                                <span className="flex-1 truncate">
                                  {t(`nav.${child.id}`, child.label)}
                                </span>
                                {child.badge && (
                                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-white/[0.06] dark:text-slate-400">
                                    {child.badge === 'Soon' ? t('badge.soon', 'Soon') : child.badge}
                                  </span>
                                )}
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
        {!collapsed && showThumb && (
          <div
            ref={thumbRef}
            aria-hidden="true"
            className="pointer-events-none absolute right-1 top-0 w-1 rounded-full bg-slate-400/50 dark:bg-slate-400/30"
            style={{ height: thumbHeight }}
          />
        )}
      </div>

      {/* Bottom User Card */}
      <div className="shrink-0 border-t border-slate-200/80 p-3 dark:border-white/[0.06]">
        <div
          title={collapsed ? `${displayName} · ${role}` : undefined}
          className={`flex items-center rounded-xl border border-slate-200/80 bg-slate-50 dark:border-white/[0.06] dark:bg-[#111C35]/70 ${
            collapsed ? 'mx-auto h-10 w-10 justify-center p-0' : 'gap-3 p-2.5'
          }`}
        >
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary ring-1 ring-primary/20 dark:bg-primary/20 dark:text-[#22D3EE] dark:ring-[#22D3EE]/30">
            {initials}
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400 dark:border-[#080F1F]"
            />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{displayName}</p>
              <p className="truncate text-[11px] capitalize text-slate-500 dark:text-slate-400">{role}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`relative z-40 hidden shrink-0 border-r border-slate-200/80 transition-all duration-200 lg:block dark:border-white/[0.08] ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#080F1F]/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-64 shadow-2xl">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}

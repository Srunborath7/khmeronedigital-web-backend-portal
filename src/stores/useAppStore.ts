'use client';

import { create } from 'zustand';
import type { AuthUser } from '@/types/auth.types';
import { DEFAULT_THEME, applyTheme, storeTheme, type Theme } from '@/libs/theme';
import { ROUTE_LABELS } from '@/libs/navigation';
import { DEFAULT_LOCALE, applyLocale, storeLocale, type Locale } from '@/libs/i18n';
import { clearNavTabs, readNavTabs, saveNavTabs } from '@/shared/utils/navTabs';

export interface NavTab {
  href: string;
  label: string;
}

interface AppState {
  sidebarCollapsed: boolean;
  currentUser: AuthUser | null;
  tabs: NavTab[];
  theme: Theme;
  /** UI and API language. LanguageProvider loads the stored choice on mount. */
  locale: Locale;
  setSidebarCollapsed: (v: boolean) => void;
  setCurrentUser: (user: AuthUser | null) => void;
  setTheme: (theme: Theme) => void;
  setLocale: (locale: Locale) => void;
  openTab: (tab: NavTab) => void;
  closeTab: (href: string) => void;
  /**
   * Puts back the strip a reload emptied. Called once per mount by
   * `RouteTracker`, before the current route is recorded.
   */
  restoreTabs: () => void;
  /** Ends the workspace with the session — see `AppHeader`'s sign-out. */
  clearTabs: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  // The left nav starts open; users collapse it from the sidebar toggle.
  sidebarCollapsed: false,
  currentUser: null,
  tabs: [],
  // ThemeProvider replaces this with the stored preference on mount.
  theme: DEFAULT_THEME,
  locale: DEFAULT_LOCALE,
  setSidebarCollapsed: (v) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('fp_sidebar_collapsed', v ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
    }
    set({ sidebarCollapsed: v });
  },
  setCurrentUser: (user) => set({ currentUser: user }),
  setTheme: (theme) => {
    storeTheme(theme);
    applyTheme(theme);
    set({ theme });
  },
  setLocale: (locale) => {
    storeLocale(locale);
    applyLocale(locale);
    set({ locale });
  },
  // The strip is written out after every change rather than on unload: a
  // reload, a crash and a closed window all leave without notice, and the only
  // moment the list is reliably in hand is the one it changed in.
  openTab: (tab) => {
    set((s) => ({
      tabs: s.tabs.find((t) => t.href === tab.href) ? s.tabs : [...s.tabs, tab],
    }));
    saveNavTabs(get().tabs.map((t) => t.href));
  },
  closeTab: (href) => {
    set((s) => ({ tabs: s.tabs.filter((t) => t.href !== href) }));
    // Closing a tab is a decision; it has to outlive the reload too, or the
    // tab the user just dismissed would come back.
    saveNavTabs(get().tabs.map((t) => t.href));
  },
  restoreTabs: () =>
    set((s) => {
      const stored = readNavTabs()
        // A route that no longer exists has no label and no page behind it, so
        // it is dropped rather than restored as a dead tab.
        .filter((href) => ROUTE_LABELS[href]);

      // The stored strip keeps the order the user arranged it in; anything
      // already open that the store did not know about — the page a reload
      // landed on, if it was recorded first — is appended rather than lost.
      const order = [
        ...stored,
        ...s.tabs.map((t) => t.href).filter((href) => !stored.includes(href)),
      ];

      // Nothing to put back: leave the array alone so subscribers are not
      // woken by an identical strip.
      if (order.length === s.tabs.length && order.every((href, i) => s.tabs[i].href === href)) {
        return s;
      }

      return {
        tabs: order.map((href) => ({
          href,
          label: s.tabs.find((t) => t.href === href)?.label ?? ROUTE_LABELS[href],
        })),
      };
    }),
  clearTabs: () => {
    clearNavTabs();
    set({ tabs: [] });
  },
}));

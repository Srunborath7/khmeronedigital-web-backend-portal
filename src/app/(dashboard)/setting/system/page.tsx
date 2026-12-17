'use client';

import Link from 'next/link';
import { Select } from '@/components/ui/Select';
import type { Locale } from '@/libs/i18n';
import { useTranslation } from '@/libs/i18n/text';
import type { Theme } from '@/libs/theme';
import { useAppStore } from '@/stores/useAppStore';
import { toast } from '@/stores/useToastStore';

export default function SystemSettingsPage() {
  const { t, locale, setLocale } = useTranslation();
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useAppStore((s) => s.setSidebarCollapsed);
  const tabs = useAppStore((s) => s.tabs);
  const clearTabs = useAppStore((s) => s.clearTabs);
  const currentUser = useAppStore((s) => s.currentUser);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            {t('settings.system.title')}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t('settings.system.subtitle')}
          </p>
        </div>

        <Link
          href="/setting"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
        >
          {t('settings.system.back')}
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Appearance & Language */}
        <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {t('settings.system.appearance_title')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t('settings.system.appearance_desc')}
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t('settings.system.theme_label')}
              </label>
              <Select
                ariaLabel={t('settings.system.theme_label')}
                value={theme}
                onChange={(val) => {
                  setTheme(val as Theme);
                  toast.success('Theme updated', `Mode set to ${val}`);
                }}
                options={[
                  { value: 'system', label: t('settings.system.theme_system') },
                  { value: 'light', label: t('settings.system.theme_light') },
                  { value: 'dark', label: t('settings.system.theme_dark') },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t('settings.system.language_label')}
              </label>
              <Select
                ariaLabel={t('settings.system.language_label')}
                value={locale}
                onChange={(val) => {
                  setLocale(val as Locale);
                  toast.success(
                    'Language updated',
                    val === 'km' ? 'ភាសាខ្មែរ (Khmer)' : 'English'
                  );
                }}
                options={[
                  { value: 'en', label: 'English (EN)' },
                  { value: 'km', label: 'ភាសាខ្មែរ (KM)' },
                ]}
              />
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                {t('settings.system.language_note')}
              </p>
            </div>
          </div>
        </div>

        {/* Workspace Navigation */}
        <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {t('settings.system.nav_title')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t('settings.system.nav_desc')}
            </p>
          </div>

          <div className="space-y-4">
            <label className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs dark:border-white/[0.08] dark:bg-[#080F1F]/60">
              <div>
                <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {t('settings.system.collapse_sidebar')}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  {t('settings.system.collapse_sidebar_desc')}
                </div>
              </div>
              <input
                type="checkbox"
                checked={sidebarCollapsed}
                onChange={(e) => {
                  setSidebarCollapsed(e.target.checked);
                  toast.success(
                    'Sidebar updated',
                    e.target.checked ? 'Sidebar collapsed' : 'Sidebar expanded'
                  );
                }}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
            </label>

            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs dark:border-white/[0.08] dark:bg-[#080F1F]/60">
              <div>
                <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {t('settings.system.open_tabs')} ({tabs.length})
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  {t('settings.system.open_tabs_desc')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearTabs();
                  toast.success('Tabs cleared', 'Saved navigation tabs were reset.');
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#111C35] dark:text-slate-200"
              >
                {t('settings.system.clear_tabs')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* System Info */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
          {t('settings.system.session_title')}
        </h2>
        <div className="mt-4 grid gap-4 text-xs sm:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-white/[0.06] dark:bg-[#080F1F]/60">
            <div className="text-slate-500 dark:text-slate-400">
              {t('settings.system.signed_in_account')}
            </div>
            <div className="mt-1 truncate font-medium text-slate-900 dark:text-[#F1F5F9]">
              {currentUser?.email ?? '—'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-white/[0.06] dark:bg-[#080F1F]/60">
            <div className="text-slate-500 dark:text-slate-400">
              {t('settings.system.role')}
            </div>
            <div className="mt-1 font-medium capitalize text-slate-900 dark:text-[#F1F5F9]">
              {currentUser?.role ?? '—'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-white/[0.06] dark:bg-[#080F1F]/60">
            <div className="text-slate-500 dark:text-slate-400">
              {t('settings.system.attendance_api')}
            </div>
            <div className="mt-1 truncate font-mono text-slate-900 dark:text-[#F1F5F9]">
              {process.env.NEXT_PUBLIC_ATTENDANCE_API_BASE_URL ?? 'http://localhost:8013'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

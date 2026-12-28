'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Select } from '@/components/ui/Select';
import {
  applyBrandingToDocument,
  BRANDING_STORAGE_KEY,
  BRANDING_UPDATED_EVENT,
  DEFAULT_BRANDING,
  GENERAL_STORAGE_KEY,
  readStoredBranding,
  type BrandingPreferences,
} from '@/libs/branding';
import type { Locale } from '@/libs/i18n';
import { useTranslation } from '@/libs/i18n/text';
import type { Theme } from '@/libs/theme';
import {
  attendanceSettingApi,
  workScheduleApi,
  type AttendanceSettingResponse,
  type WorkScheduleResponse,
} from '@/services/attendance';
import { systemSettingApi } from '@/services/employee';
import { useAppStore } from '@/stores/useAppStore';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

type SettingsTab = 'general' | 'branding' | 'working_time' | 'leave_policy' | 'security';

interface GeneralPreferences {
  systemName: string;
  supportEmail: string;
  supportPhone: string;
  timeZone: string;
  dateFormat: string;
  timeFormat: string;
  numberFormat: string;
  currency: string;
  weekStartsOn: string;
}

const DEFAULT_GENERAL: GeneralPreferences = {
  systemName: 'KhmerOneDigital',
  supportEmail: 'support@khmeronedigital.com',
  supportPhone: '012 345 678',
  timeZone: 'Asia/Phnom_Penh',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',
  numberFormat: '1,234.56',
  currency: 'USD',
  weekStartsOn: 'monday',
};

const STORAGE_KEY = GENERAL_STORAGE_KEY;

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

function readStoredGeneral(): GeneralPreferences {
  if (typeof window === 'undefined') return DEFAULT_GENERAL;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_GENERAL;
    return { ...DEFAULT_GENERAL, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_GENERAL;
  }
}

export default function SystemSettingsPage() {
  const { locale, setLocale } = useTranslation();
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useAppStore((s) => s.setSidebarCollapsed);
  const tabs = useAppStore((s) => s.tabs);
  const clearTabs = useAppStore((s) => s.clearTabs);
  const currentUser = useAppStore((s) => s.currentUser);

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  // General & Region preferences
  const [general, setGeneral] = useState<GeneralPreferences>(readStoredGeneral);
  const [branding, setBranding] = useState<BrandingPreferences>(readStoredBranding);
  const [draftLocale, setDraftLocale] = useState<Locale>(locale);
  const [draftTheme, setDraftTheme] = useState<Theme>(theme);
  const [systemNameError, setSystemNameError] = useState<string | null>(null);

  // Working Time (Attendance Settings API)
  const [existingSetting, setExistingSetting] =
    useState<AttendanceSettingResponse | null>(null);
  const [workSchedules, setWorkSchedules] = useState<WorkScheduleResponse[]>([]);
  const [defaultScheduleId, setDefaultScheduleId] = useState('');
  const [graceMinutes, setGraceMinutes] = useState('15');
  const [requireGps, setRequireGps] = useState(false);
  const [enforceGeofence, setEnforceGeofence] = useState(false);
  const [allowRemote, setAllowRemote] = useState(true);
  const [allowMobile, setAllowMobile] = useState(true);
  const [allowWeb, setAllowWeb] = useState(true);
  const [autoCheckOut, setAutoCheckOut] = useState(false);
  const [autoCheckOutTime, setAutoCheckOutTime] = useState('18:00');

  const loadAttendanceSettings = useCallback(async () => {
    const [settingsRes, schedulesRes] = await Promise.all([
      attendanceSettingApi.list({ limit: 10 }).catch(() => ({ data: [] })),
      workScheduleApi.list({ limit: 100, is_active: true }).catch(() => ({ data: [] })),
    ]);
    const list = settingsRes.data ?? [];
    const primary = list.find((s) => s.branch_id === null) ?? list[0] ?? null;
    setExistingSetting(primary);
    setWorkSchedules(schedulesRes.data ?? []);
    if (primary) {
      setDefaultScheduleId(primary.default_work_schedule_id ?? '');
      setGraceMinutes(String(primary.default_grace_minutes));
      setRequireGps(primary.require_gps);
      setEnforceGeofence(primary.enforce_geofence);
      setAllowRemote(primary.allow_remote_check_in);
      setAllowMobile(primary.allow_mobile_check_in);
      setAllowWeb(primary.allow_web_check_in);
      setAutoCheckOut(primary.auto_check_out_enabled);
      setAutoCheckOutTime(
        primary.auto_check_out_time ? primary.auto_check_out_time.slice(0, 5) : '18:00'
      );
    }
  }, []);

  const loadSystemSettings = useCallback(async () => {
    try {
      const res = await systemSettingApi.get();
      if (!res.data) return;
      const d = res.data;
      const nextGeneral: GeneralPreferences = {
        systemName: d.system_name || DEFAULT_GENERAL.systemName,
        supportEmail: d.support_email ?? '',
        supportPhone: d.support_phone ?? '',
        timeZone: d.time_zone || DEFAULT_GENERAL.timeZone,
        dateFormat: d.date_format || DEFAULT_GENERAL.dateFormat,
        timeFormat: d.time_format || DEFAULT_GENERAL.timeFormat,
        numberFormat: d.number_format || DEFAULT_GENERAL.numberFormat,
        currency: d.currency || DEFAULT_GENERAL.currency,
        weekStartsOn: d.week_starts_on || DEFAULT_GENERAL.weekStartsOn,
      };
      const nextBranding: BrandingPreferences = {
        logoUrl: d.logo_url ?? DEFAULT_BRANDING.logoUrl,
        faviconUrl: d.favicon_url ?? DEFAULT_BRANDING.faviconUrl,
        signInBgUrl: d.sign_in_bg_url ?? DEFAULT_BRANDING.signInBgUrl,
        primaryColor: d.primary_color || DEFAULT_BRANDING.primaryColor,
        emailFooter: d.email_footer ?? DEFAULT_BRANDING.emailFooter,
      };
      setGeneral(nextGeneral);
      setBranding(nextBranding);
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextGeneral));
        localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(nextBranding));
        applyBrandingToDocument(nextBranding);
        window.dispatchEvent(new Event(BRANDING_UPDATED_EVENT));
      }
    } catch {
      // Keep localStorage fallback if API is unreachable.
    }
  }, []);

  useEffect(() => {
    loadAttendanceSettings();
    loadSystemSettings();
  }, [loadAttendanceSettings, loadSystemSettings]);

  function handleDiscard() {
    setGeneral(readStoredGeneral());
    const storedBranding = readStoredBranding();
    setBranding(storedBranding);
    applyBrandingToDocument(storedBranding);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(BRANDING_UPDATED_EVENT));
    }
    setDraftLocale(locale);
    setDraftTheme(theme);
    setSystemNameError(null);
    loadAttendanceSettings();
    loadSystemSettings();
    toast.success('Changes discarded');
  }

  async function handleResetDefault() {
    setResetting(true);
    try {
      const res = await systemSettingApi.reset();
      const d = res.data;
      const nextGeneral: GeneralPreferences = {
        systemName: d?.system_name ?? DEFAULT_GENERAL.systemName,
        supportEmail: d?.support_email ?? DEFAULT_GENERAL.supportEmail,
        supportPhone: d?.support_phone ?? DEFAULT_GENERAL.supportPhone,
        timeZone: d?.time_zone ?? DEFAULT_GENERAL.timeZone,
        dateFormat: d?.date_format ?? DEFAULT_GENERAL.dateFormat,
        timeFormat: d?.time_format ?? DEFAULT_GENERAL.timeFormat,
        numberFormat: d?.number_format ?? DEFAULT_GENERAL.numberFormat,
        currency: d?.currency ?? DEFAULT_GENERAL.currency,
        weekStartsOn: d?.week_starts_on ?? DEFAULT_GENERAL.weekStartsOn,
      };
      const nextBranding: BrandingPreferences = {
        logoUrl: d?.logo_url ?? DEFAULT_BRANDING.logoUrl,
        faviconUrl: d?.favicon_url ?? DEFAULT_BRANDING.faviconUrl,
        signInBgUrl: d?.sign_in_bg_url ?? DEFAULT_BRANDING.signInBgUrl,
        primaryColor: d?.primary_color ?? DEFAULT_BRANDING.primaryColor,
        emailFooter: d?.email_footer ?? DEFAULT_BRANDING.emailFooter,
      };
      setGeneral(nextGeneral);
      setBranding(nextBranding);
      setSystemNameError(null);
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextGeneral));
        localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(nextBranding));
        applyBrandingToDocument(nextBranding);
        window.dispatchEvent(new Event(BRANDING_UPDATED_EVENT));
      }
      toast.success('Reset to default', 'Default system and branding settings restored.');
    } catch (err) {
      toast.error(
        'Reset failed',
        err instanceof ApiError ? err.message : 'Unable to reset settings.'
      );
    } finally {
      setResetting(false);
    }
  }

  async function handleSave() {
    if (!general.systemName.trim()) {
      setSystemNameError('Required');
      setActiveTab('general');
      return;
    }

    setSaving(true);
    try {
      const savedRes = await systemSettingApi.upsert({
        system_name: general.systemName.trim(),
        support_email: general.supportEmail.trim() || null,
        support_phone: general.supportPhone.trim() || null,
        time_zone: general.timeZone,
        date_format: general.dateFormat,
        time_format: general.timeFormat,
        number_format: general.numberFormat,
        currency: general.currency,
        week_starts_on: general.weekStartsOn,
        logo_url: branding.logoUrl.trim() || null,
        favicon_url: branding.faviconUrl.trim() || null,
        sign_in_bg_url: branding.signInBgUrl.trim() || null,
        primary_color: /^#[0-9A-Fa-f]{6}$/.test(branding.primaryColor.trim())
          ? branding.primaryColor.trim().toUpperCase()
          : DEFAULT_BRANDING.primaryColor,
        email_footer: branding.emailFooter.trim() || null,
      });

      if (typeof window !== 'undefined') {
        const nextBranding: BrandingPreferences = {
          ...branding,
          primaryColor: savedRes.data?.primary_color ?? branding.primaryColor,
        };
        setBranding(nextBranding);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(general));
        localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(nextBranding));
        applyBrandingToDocument(nextBranding);
        window.dispatchEvent(new Event(BRANDING_UPDATED_EVENT));
      }
      setLocale(draftLocale);
      setTheme(draftTheme);

      if (activeTab === 'working_time' || existingSetting !== null) {
        const parsedGrace = Number(graceMinutes);
        const payload = {
          require_gps: requireGps,
          enforce_geofence: enforceGeofence,
          allow_remote_check_in: allowRemote,
          allow_mobile_check_in: allowMobile,
          allow_web_check_in: allowWeb,
          default_work_schedule_id: defaultScheduleId || null,
          default_grace_minutes:
            Number.isFinite(parsedGrace) && parsedGrace >= 0 ? parsedGrace : 15,
          auto_check_out_enabled: autoCheckOut,
          auto_check_out_time: autoCheckOut ? `${autoCheckOutTime}:00` : null,
        };
        if (existingSetting) {
          const res = await attendanceSettingApi.update(existingSetting.id, payload);
          if (res.data) setExistingSetting(res.data);
        } else {
          const res = await attendanceSettingApi.create(payload);
          if (res.data) setExistingSetting(res.data);
        }
      }

      toast.success('Settings saved', 'Your workspace defaults have been updated.');
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save settings.'
      );
    } finally {
      setSaving(false);
    }
  }

  const TABS: Array<{ key: SettingsTab; label: string }> = [
    { key: 'general', label: 'General' },
    { key: 'branding', label: 'Branding' },
    { key: 'working_time', label: 'Working Time' },
    { key: 'leave_policy', label: 'Leave Policy' },
    { key: 'security', label: 'Security' },
  ];

  return (
    <div className="space-y-4">
      {/* Breadcrumb + Top-Right Discard / Save Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <Link
            href="/setting"
            className="text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            System Settings
          </Link>
          <span className="text-slate-400 dark:text-slate-600">/</span>
          <span className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Settings
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={resetting || saving}
            onClick={handleResetDefault}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/[0.08] dark:bg-[#111C35] dark:text-slate-200 dark:hover:bg-white/[0.06]"
          >
            {resetting ? 'Resetting...' : 'Reset Default'}
          </button>
          <button
            type="button"
            onClick={handleDiscard}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#111C35] dark:text-slate-200 dark:hover:bg-white/[0.06]"
          >
            × Discard
          </button>
          <button
            type="button"
            disabled={saving || resetting}
            onClick={handleSave}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Main Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        {/* Header */}
        <div className="flex items-start gap-3.5 px-6 pt-6 pb-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20 dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:ring-[#22D3EE]/25">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="4" x2="20" y1="21" y2="21" />
              <line x1="4" x2="20" y1="14" y2="14" />
              <line x1="4" x2="20" y1="7" y2="7" />
              <circle cx="9" cy="7" r="2" />
              <circle cx="15" cy="14" r="2" />
              <circle cx="9" cy="21" r="2" />
            </svg>
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              Settings
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              The defaults every module, branch and employee falls back to — set here once for{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {general.systemName || 'Workspace'}
              </span>
              .
            </p>
          </div>
        </div>

        {/* Horizontal Tab Bar */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200/80 px-6 dark:border-white/[0.08]">
          {TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs font-medium transition ${
                  active
                    ? 'border-primary text-primary dark:border-[#22D3EE] dark:text-[#22D3EE]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-6">
          {activeTab === 'general' && (
            <div className="space-y-8">
              {/* Identity */}
              <div className="space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Identity
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    How this system names itself to its people.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      className={`block text-xs font-medium ${
                        systemNameError
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      System name *
                      {systemNameError && (
                        <span className="ml-1.5 font-normal">({systemNameError})</span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={general.systemName}
                      onChange={(e) => {
                        setGeneral((g) => ({ ...g, systemName: e.target.value }));
                        if (systemNameError) setSystemNameError(null);
                      }}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Support email
                    </label>
                    <input
                      type="email"
                      value={general.supportEmail}
                      onChange={(e) =>
                        setGeneral((g) => ({ ...g, supportEmail: e.target.value }))
                      }
                      className={INPUT_CLASS}
                    />
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      Where staff are told to write when something is wrong.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Support phone
                    </label>
                    <input
                      type="text"
                      value={general.supportPhone}
                      onChange={(e) =>
                        setGeneral((g) => ({ ...g, supportPhone: e.target.value }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Default language
                    </label>
                    <Select
                      ariaLabel="Default language"
                      value={draftLocale}
                      onChange={(val) => setDraftLocale(val as Locale)}
                      options={[
                        { value: 'en', label: 'English' },
                        { value: 'km', label: 'ភាសាខ្មែរ (Khmer)' },
                      ]}
                    />
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      What a new account starts in (also sent as X-Language).
                    </p>
                  </div>
                </div>
              </div>

              {/* Region & format */}
              <div className="space-y-4 border-t border-slate-100 pt-6 dark:border-white/[0.08]">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Region &amp; format
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Read by every screen that prints a date, a time or an amount — set here, they agree everywhere.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Time zone
                    </label>
                    <Select
                      ariaLabel="Time zone"
                      value={general.timeZone}
                      onChange={(val) =>
                        setGeneral((g) => ({ ...g, timeZone: val }))
                      }
                      options={[
                        { value: 'Asia/Phnom_Penh', label: 'Asia/Phnom Penh (UTC+7)' },
                        { value: 'Asia/Bangkok', label: 'Asia/Bangkok (UTC+7)' },
                        { value: 'Asia/Singapore', label: 'Asia/Singapore (UTC+8)' },
                        { value: 'UTC', label: 'UTC (UTC+0)' },
                      ]}
                    />
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      Attendance stamps and report cut-offs are read in it.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Date format
                    </label>
                    <Select
                      ariaLabel="Date format"
                      value={general.dateFormat}
                      onChange={(val) =>
                        setGeneral((g) => ({ ...g, dateFormat: val }))
                      }
                      options={[
                        { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY — 31/12/2026' },
                        { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD — 2026-12-31' },
                        { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY — 12/31/2026' },
                      ]}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Time format
                    </label>
                    <Select
                      ariaLabel="Time format"
                      value={general.timeFormat}
                      onChange={(val) =>
                        setGeneral((g) => ({ ...g, timeFormat: val }))
                      }
                      options={[
                        { value: '24h', label: '24-hour — 17:30' },
                        { value: '12h', label: '12-hour — 05:30 PM' },
                      ]}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Number format
                    </label>
                    <Select
                      ariaLabel="Number format"
                      value={general.numberFormat}
                      onChange={(val) =>
                        setGeneral((g) => ({ ...g, numberFormat: val }))
                      }
                      options={[
                        { value: '1,234.56', label: '1,234.56' },
                        { value: '1.234,56', label: '1.234,56' },
                      ]}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Default currency
                    </label>
                    <Select
                      ariaLabel="Default currency"
                      value={general.currency}
                      onChange={(val) =>
                        setGeneral((g) => ({ ...g, currency: val }))
                      }
                      options={[
                        { value: 'USD', label: 'USD ($)' },
                        { value: 'KHR', label: 'KHR (៛)' },
                      ]}
                    />
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      What amounts are shown in outside payroll.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Week starts on
                    </label>
                    <Select
                      ariaLabel="Week starts on"
                      value={general.weekStartsOn}
                      onChange={(val) =>
                        setGeneral((g) => ({ ...g, weekStartsOn: val }))
                      }
                      options={[
                        { value: 'monday', label: 'Monday' },
                        { value: 'sunday', label: 'Sunday' },
                      ]}
                    />
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      How calendars and timesheets are laid out.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'branding' && (
            <div className="space-y-8">
              {/* Marks */}
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3 dark:border-white/[0.08]">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Marks
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    The images the portal and its emails carry.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Logo URL
                    </label>
                    <input
                      type="text"
                      value={branding.logoUrl}
                      onChange={(e) =>
                        setBranding((p) => ({ ...p, logoUrl: e.target.value }))
                      }
                      placeholder="/logo.png"
                      className={INPUT_CLASS}
                    />
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      Shown in the sidebar and on the sign-in screen.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Favicon URL
                    </label>
                    <input
                      type="text"
                      value={branding.faviconUrl}
                      onChange={(e) =>
                        setBranding((p) => ({ ...p, faviconUrl: e.target.value }))
                      }
                      placeholder="/favicon.ico"
                      className={INPUT_CLASS}
                    />
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      The browser tab icon.
                    </p>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Sign-in background URL
                    </label>
                    <input
                      type="text"
                      value={branding.signInBgUrl}
                      onChange={(e) =>
                        setBranding((p) => ({ ...p, signInBgUrl: e.target.value }))
                      }
                      placeholder="Leave empty for the default gradient"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              {/* Colour */}
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3 dark:border-white/[0.08]">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Colour
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    The accent every button and highlight is drawn in.
                  </p>
                </div>

                <div className="max-w-md space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Primary colour
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      aria-label="Primary colour picker"
                      value={
                        /^#[0-9A-Fa-f]{6}$/.test(branding.primaryColor)
                          ? branding.primaryColor
                          : '#0D87FF'
                      }
                      onChange={(e) =>
                        setBranding((p) => ({
                          ...p,
                          primaryColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white p-1 dark:border-white/[0.1] dark:bg-[#080F1F]"
                    />
                    <input
                      type="text"
                      value={branding.primaryColor}
                      onChange={(e) =>
                        setBranding((p) => ({ ...p, primaryColor: e.target.value }))
                      }
                      placeholder="#0D87FF"
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </div>
                </div>
              </div>

              {/* Email */}
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3 dark:border-white/[0.08]">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Email
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Appended under every message the system sends on its own.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Email footer
                  </label>
                  <textarea
                    rows={3}
                    value={branding.emailFooter}
                    onChange={(e) =>
                      setBranding((p) => ({ ...p, emailFooter: e.target.value }))
                    }
                    placeholder="e.g. KhmerOneDigital · Phnom Penh"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Appearance & Navigation */}
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3 dark:border-white/[0.08]">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Appearance &amp; Navigation
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Theme mode, sidebar behavior, and saved navigation tabs.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Theme Mode
                    </label>
                    <Select
                      ariaLabel="Theme Mode"
                      value={draftTheme}
                      onChange={(val) => setDraftTheme(val as Theme)}
                      options={[
                        { value: 'system', label: 'System (Auto)' },
                        { value: 'light', label: 'Light' },
                        { value: 'dark', label: 'Dark' },
                      ]}
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs dark:border-white/[0.08] dark:bg-[#080F1F]/60">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                        Collapse Sidebar
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        Toggle anytime with ⌘B / Ctrl+B
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={sidebarCollapsed}
                      onChange={(e) => setSidebarCollapsed(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-primary"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs dark:border-white/[0.08] dark:bg-[#080F1F]/60">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      Open Navigation Tabs ({tabs.length})
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      Reset all saved tabs in the top bar.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearTabs();
                      toast.success('Tabs cleared');
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#111C35] dark:text-slate-200"
                  >
                    Clear Tabs
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'working_time' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Attendance &amp; Working Time Policy
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Default schedule, GPS geofence enforcement, and auto check-out rules.
                  </p>
                </div>
                <Link
                  href="/attendance/locations"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/5 dark:border-white/[0.08] dark:text-[#22D3EE]"
                >
                  Manage Check-in Locations →
                </Link>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Default Work Schedule
                  </label>
                  <Select
                    ariaLabel="Default Work Schedule"
                    value={defaultScheduleId}
                    onChange={setDefaultScheduleId}
                    options={[
                      { value: '', label: 'None' },
                      ...workSchedules.map((ws) => ({
                        value: ws.id,
                        label: ws.name,
                      })),
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Default Grace Minutes
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    value={graceMinutes}
                    onChange={(e) => setGraceMinutes(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    label: 'Require GPS Coordinates',
                    checked: requireGps,
                    onChange: (v: boolean) => {
                      setRequireGps(v);
                      if (!v) setEnforceGeofence(false);
                    },
                  },
                  {
                    label: 'Enforce Geofence Radius',
                    checked: enforceGeofence,
                    onChange: (v: boolean) => {
                      setEnforceGeofence(v);
                      if (v) setRequireGps(true);
                    },
                  },
                  {
                    label: 'Allow Remote Check-in',
                    checked: allowRemote,
                    onChange: setAllowRemote,
                  },
                  {
                    label: 'Allow Mobile Check-in',
                    checked: allowMobile,
                    onChange: setAllowMobile,
                  },
                  {
                    label: 'Allow Web Check-in',
                    checked: allowWeb,
                    onChange: setAllowWeb,
                  },
                  {
                    label: 'Enable Auto Check-out',
                    checked: autoCheckOut,
                    onChange: setAutoCheckOut,
                  },
                ].map((item) => (
                  <label
                    key={item.label}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#080F1F]/60 dark:text-slate-200"
                  >
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.onChange(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-primary"
                    />
                  </label>
                ))}
              </div>

              {autoCheckOut && (
                <div className="max-w-xs space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Auto Check-out Time
                  </label>
                  <input
                    type="time"
                    value={autoCheckOutTime}
                    onChange={(e) => setAutoCheckOutTime(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === 'leave_policy' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Leave Policy &amp; Types
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage annual allowances, paid/unpaid rules, and employee leave requests.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Link
                  href="/attendance/settings"
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 transition hover:border-primary/40 dark:border-white/[0.08] dark:bg-[#080F1F]/60"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Leave Types →
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Configure Annual, Sick, Maternity, and Unpaid leave policies.
                  </p>
                </Link>
                <Link
                  href="/attendance/leaves"
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 transition hover:border-primary/40 dark:border-white/[0.08] dark:bg-[#080F1F]/60"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Leave Requests →
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Review, approve, or reject employee leave submissions.
                  </p>
                </Link>
                <Link
                  href="/employee/settings"
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 transition hover:border-primary/40 dark:border-white/[0.08] dark:bg-[#080F1F]/60"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Employee &amp; Resign Settings →
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Configure employee types, resign types, and resignation workflow statuses.
                  </p>
                </Link>
                <Link
                  href="/employee/resigns"
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 transition hover:border-primary/40 dark:border-white/[0.08] dark:bg-[#080F1F]/60"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Resignations →
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Track employee separations, exit checklists, and blacklist status.
                  </p>
                </Link>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Session &amp; Access Control
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Current session details and RBAC administration.
                </p>
              </div>
              <div className="grid gap-4 text-xs sm:grid-cols-3">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-white/[0.06] dark:bg-[#080F1F]/60">
                  <div className="text-slate-500 dark:text-slate-400">
                    Signed-in Account
                  </div>
                  <div className="mt-1 truncate font-medium text-slate-900 dark:text-[#F1F5F9]">
                    {currentUser?.email ?? '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-white/[0.06] dark:bg-[#080F1F]/60">
                  <div className="text-slate-500 dark:text-slate-400">Role</div>
                  <div className="mt-1 font-medium capitalize text-slate-900 dark:text-[#F1F5F9]">
                    {currentUser?.role ?? '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-white/[0.06] dark:bg-[#080F1F]/60">
                  <div className="text-slate-500 dark:text-slate-400">
                    Attendance API
                  </div>
                  <div className="mt-1 truncate font-mono text-slate-900 dark:text-[#F1F5F9]">
                    {process.env.NEXT_PUBLIC_ATTENDANCE_API_BASE_URL ??
                      'http://localhost:8013'}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/setting/admin-users"
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-200"
                >
                  Admin Users →
                </Link>
                <Link
                  href="/setting/roles-permissions"
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-200"
                >
                  Roles &amp; Permissions →
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

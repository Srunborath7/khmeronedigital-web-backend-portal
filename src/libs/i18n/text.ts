'use client';

import type { Locale } from '@/libs/i18n';
import { useAppStore } from '@/stores/useAppStore';
import { EN_TEXT } from './text.en';
import { KM_TEXT } from './text.kh';

export const TEXT: Record<Locale, Record<string, string>> = {
  en: EN_TEXT,
  km: KM_TEXT,
};

export function translate(
  locale: Locale,
  key: string,
  fallback?: string
): string {
  return TEXT[locale]?.[key] ?? TEXT.en[key] ?? fallback ?? key;
}

export function useTranslation() {
  const locale = useAppStore((s) => s.locale);
  const setLocale = useAppStore((s) => s.setLocale);

  return {
    locale,
    setLocale,
    t: (key: string, fallback?: string) => translate(locale, key, fallback),
  };
}

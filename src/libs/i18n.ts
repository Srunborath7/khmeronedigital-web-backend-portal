export type Locale = 'en' | 'km';

export const DEFAULT_LOCALE: Locale = 'en';
const LOCALE_STORAGE_KEY = 'fp_locale';

export function readStoredLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  const raw = localStorage.getItem(LOCALE_STORAGE_KEY);
  return raw === 'en' || raw === 'km' ? raw : DEFAULT_LOCALE;
}

export function storeLocale(locale: Locale): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LOCALE_STORAGE_KEY, locale);
}

export function applyLocale(locale: Locale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
}

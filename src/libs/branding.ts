export const GENERAL_STORAGE_KEY = 'fp_system_general_settings';
export const BRANDING_STORAGE_KEY = 'fp_system_branding_settings';
export const BRANDING_UPDATED_EVENT = 'fp-branding-updated';

export interface BrandingPreferences {
  logoUrl: string;
  faviconUrl: string;
  signInBgUrl: string;
  primaryColor: string;
  emailFooter: string;
}

export const DEFAULT_BRANDING: BrandingPreferences = {
  logoUrl: '',
  faviconUrl: '/favicon.ico',
  signInBgUrl: '',
  primaryColor: '#2563EB',
  emailFooter: '',
};

export function readStoredBranding(): BrandingPreferences {
  if (typeof window === 'undefined') return DEFAULT_BRANDING;
  try {
    const raw = localStorage.getItem(BRANDING_STORAGE_KEY);
    if (!raw) return DEFAULT_BRANDING;
    return { ...DEFAULT_BRANDING, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_BRANDING;
  }
}

export function readStoredSystemName(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = localStorage.getItem(GENERAL_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { systemName?: string };
    return (parsed.systemName ?? '').trim();
  } catch {
    return '';
  }
}

export function applyBrandingToDocument(branding: BrandingPreferences): void {
  if (typeof document === 'undefined') return;

  const hex = branding.primaryColor.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
    document.documentElement.style.setProperty('--accent-primary', hex);
  } else {
    document.documentElement.style.removeProperty('--accent-primary');
  }

  const favicon = branding.faviconUrl.trim();
  if (favicon) {
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = favicon;
  }
}

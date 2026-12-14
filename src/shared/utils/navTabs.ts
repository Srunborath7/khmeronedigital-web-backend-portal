const NAV_TABS_KEY = 'fp_nav_tabs';

export function readNavTabs(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(NAV_TABS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveNavTabs(hrefs: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NAV_TABS_KEY, JSON.stringify(hrefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearNavTabs(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(NAV_TABS_KEY);
}

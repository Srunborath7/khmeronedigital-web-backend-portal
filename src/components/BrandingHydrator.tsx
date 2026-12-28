'use client';

import { useEffect } from 'react';
import {
  applyBrandingToDocument,
  BRANDING_STORAGE_KEY,
  BRANDING_UPDATED_EVENT,
  DEFAULT_BRANDING,
  GENERAL_STORAGE_KEY,
  readStoredBranding,
  type BrandingPreferences,
} from '@/libs/branding';
import { systemSettingApi } from '@/services/employee';

export function BrandingHydrator() {
  useEffect(() => {
    const syncLocal = () => applyBrandingToDocument(readStoredBranding());
    syncLocal();

    let active = true;
    systemSettingApi
      .get()
      .then((res) => {
        if (!active || !res.data) return;
        const d = res.data;
        const nextBranding: BrandingPreferences = {
          logoUrl: d.logo_url ?? DEFAULT_BRANDING.logoUrl,
          faviconUrl: d.favicon_url ?? DEFAULT_BRANDING.faviconUrl,
          signInBgUrl: d.sign_in_bg_url ?? DEFAULT_BRANDING.signInBgUrl,
          primaryColor: d.primary_color || DEFAULT_BRANDING.primaryColor,
          emailFooter: d.email_footer ?? DEFAULT_BRANDING.emailFooter,
        };
        localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(nextBranding));
        const existingGeneral = localStorage.getItem(GENERAL_STORAGE_KEY);
        const parsedGeneral = existingGeneral ? JSON.parse(existingGeneral) : {};
        localStorage.setItem(
          GENERAL_STORAGE_KEY,
          JSON.stringify({
            ...parsedGeneral,
            systemName: d.system_name,
            supportEmail: d.support_email ?? '',
            supportPhone: d.support_phone ?? '',
            timeZone: d.time_zone,
            dateFormat: d.date_format,
            timeFormat: d.time_format,
            numberFormat: d.number_format,
            currency: d.currency,
            weekStartsOn: d.week_starts_on,
          })
        );
        applyBrandingToDocument(nextBranding);
        window.dispatchEvent(new Event(BRANDING_UPDATED_EVENT));
      })
      .catch(() => {
        // Ignore when unauthenticated or offline; localStorage fallback already applied.
      });

    window.addEventListener(BRANDING_UPDATED_EVENT, syncLocal);
    window.addEventListener('storage', syncLocal);
    return () => {
      active = false;
      window.removeEventListener(BRANDING_UPDATED_EVENT, syncLocal);
      window.removeEventListener('storage', syncLocal);
    };
  }, []);

  return null;
}

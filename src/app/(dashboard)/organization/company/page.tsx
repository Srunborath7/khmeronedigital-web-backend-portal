'use client';

import { Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { getTenantCode } from '@/libs/session';
import {
  companyApi,
  type CompanyResponse,
  type CompanyWebsite,
} from '@/services/organization';
import { useAppStore } from '@/stores/useAppStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500';

interface WebsiteEntry {
  key: string;
  value: string;
}

function parseWebsiteEntries(website: CompanyWebsite | undefined): WebsiteEntry[] {
  if (!website) return [];
  if (typeof website === 'string') {
    return website ? [{ key: 'main', value: website }] : [];
  }
  if (Array.isArray(website)) {
    return website.map((value, idx) => ({
      key: idx === 0 ? 'main' : `link_${idx + 1}`,
      value: String(value ?? ''),
    }));
  }
  if (typeof website === 'object') {
    return Object.entries(website).map(([key, value]) => ({
      key,
      value: String(value ?? ''),
    }));
  }
  return [];
}

function serializeWebsiteEntries(
  entries: WebsiteEntry[]
): Record<string, string> | null {
  const obj: Record<string, string> = {};
  for (const entry of entries) {
    const k = entry.key.trim();
    const v = entry.value.trim();
    if (k && v) {
      obj[k] = v;
    }
  }
  return Object.keys(obj).length > 0 ? obj : null;
}

function OrganizationCompanyContent() {
  const searchParams = useSearchParams();
  const requestedCompanyId = searchParams.get('id');
  const { currentUser, setCurrentUser } = useAppStore();
  const ownCompanyCode = currentUser?.CompanyCode ?? '';

  const [company, setCompany] = useState<CompanyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [industry, setIndustry] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');
  const [taxId, setTaxId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [websiteEntries, setWebsiteEntries] = useState<WebsiteEntry[]>([]);
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [isActive, setIsActive] = useState(true);

  function populateForm(data: CompanyResponse) {
    setCompany(data);
    setName(data.name);
    setLegalName(data.legal_name);
    setBusinessType(data.business_type);
    setIndustry(data.industry);
    setRegistrationNo(data.registration_no ?? '');
    setTaxId(data.tax_id ?? '');
    setPhone(data.phone ?? '');
    setEmail(data.email ?? '');
    setWebsiteEntries(parseWebsiteEntries(data.website));
    setOwnerName(data.owner_name ?? '');
    setOwnerPhone(data.owner_phone ?? '');
    setOwnerEmail(data.owner_email ?? '');
    setIsActive(data.is_active);
  }

  useEffect(() => {
    let active = true;

    async function loadCompany() {
      const lookupKey = requestedCompanyId || ownCompanyCode || getTenantCode();
      try {
        if (lookupKey) {
          const detail = await companyApi.getById(lookupKey);
          if (active && detail.data) {
            populateForm(detail.data);
          }
          return;
        }

        const listRes = await companyApi.list({ limit: 1 });
        const found = listRes.data?.[0];
        if (found) {
          const detail = await companyApi.getById(found.id);
          if (active) {
            populateForm(detail.data ?? found);
          }
        }
      } catch (err) {
        if (!active) return;
        // 404 means the company profile hasn't been created yet for this company_code
        if (err instanceof ApiError && err.status === 404) {
          return;
        }
        setError(
          err instanceof ApiError ? err.message : 'Unable to load company profile.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCompany();
    return () => {
      active = false;
    };
  }, [requestedCompanyId, ownCompanyCode]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !legalName.trim() || !businessType.trim() || !industry.trim()) {
      return;
    }

    setSaving(true);
    setError(null);
    setSavedNotice(false);

    const payload = {
      name: name.trim(),
      legal_name: legalName.trim(),
      business_type: businessType.trim(),
      industry: industry.trim(),
      registration_no: registrationNo.trim() || null,
      tax_id: taxId.trim() || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
      website: serializeWebsiteEntries(websiteEntries),
      owner_name: ownerName.trim() || null,
      owner_phone: ownerPhone.trim() || null,
      owner_email: ownerEmail.trim() || null,
      is_active: isActive,
    };

    try {
      const res = company
        ? await companyApi.update(company.id, payload)
        : await companyApi.create(payload);

      if (res.data) {
        populateForm(res.data);
        const latestUser = useAppStore.getState().currentUser;
        if (latestUser) {
          setCurrentUser({ ...latestUser, CompanyName: res.data.name });
        }
      }
      setSavedNotice(true);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to save company profile.'
      );
    } finally {
      setSaving(false);
    }
  }

  const hasChanges = useMemo(() => {
    const currentWeb = JSON.stringify(serializeWebsiteEntries(websiteEntries));
    if (!company) {
      return Boolean(
        name.trim() ||
          legalName.trim() ||
          businessType.trim() ||
          industry.trim() ||
          registrationNo.trim() ||
          taxId.trim() ||
          phone.trim() ||
          email.trim() ||
          currentWeb !== 'null' ||
          ownerName.trim() ||
          ownerPhone.trim() ||
          ownerEmail.trim()
      );
    }
    const savedWeb = JSON.stringify(
      serializeWebsiteEntries(parseWebsiteEntries(company.website))
    );
    return (
      name.trim() !== company.name ||
      legalName.trim() !== company.legal_name ||
      businessType.trim() !== company.business_type ||
      industry.trim() !== company.industry ||
      (registrationNo.trim() || '') !== (company.registration_no ?? '') ||
      (taxId.trim() || '') !== (company.tax_id ?? '') ||
      (phone.trim() || '') !== (company.phone ?? '') ||
      (email.trim() || '') !== (company.email ?? '') ||
      currentWeb !== savedWeb ||
      (ownerName.trim() || '') !== (company.owner_name ?? '') ||
      (ownerPhone.trim() || '') !== (company.owner_phone ?? '') ||
      (ownerEmail.trim() || '') !== (company.owner_email ?? '') ||
      isActive !== company.is_active
    );
  }, [
    company,
    name,
    legalName,
    businessType,
    industry,
    registrationNo,
    taxId,
    phone,
    email,
    websiteEntries,
    ownerName,
    ownerPhone,
    ownerEmail,
    isActive,
  ]);

  const displayCode = company?.company_code || ownCompanyCode || '—';

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
            <Link
              href="/organization"
              className="transition hover:text-primary dark:hover:text-[#22D3EE]"
            >
              Organization
            </Link>
            <span>/</span>
            <span className="text-primary dark:text-[#22D3EE]">Company</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              {company ? company.name : 'Company Profile'}
            </h1>
            <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-medium text-primary dark:border-[#22D3EE]/25 dark:bg-[#06B6D4]/15 dark:text-[#22D3EE]">
              Code: {displayCode}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {company
              ? 'Update your company profile, registration, and owner contact details.'
              : 'Set up your company profile for this workspace.'}
          </p>
        </div>

        {company?.code && (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-xs dark:border-white/[0.08] dark:bg-[#080F1F]">
            <span className="text-slate-400">Profile ID: </span>
            <span className="font-mono font-semibold text-slate-700 dark:text-[#F1F5F9]">
              {company.code}
            </span>
          </div>
        )}
      </div>

      {savedNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          Company profile saved successfully.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading company profile...
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
        >
          {/* Business Information */}
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Company Information
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Company Code (View Only)
                </label>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={displayCode}
                  className={`${INPUT_CLASS} cursor-not-allowed font-mono opacity-70`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Legal Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={legalName}
                  onChange={(e) => {
                    setLegalName(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Business Type *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={businessType}
                  onChange={(e) => {
                    setBusinessType(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Industry *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={industry}
                  onChange={(e) => {
                    setIndustry(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Registration No.
                </label>
                <input
                  type="text"
                  value={registrationNo}
                  onChange={(e) => {
                    setRegistrationNo(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tax ID
                </label>
                <input
                  type="text"
                  value={taxId}
                  onChange={(e) => {
                    setTaxId(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Contact & Website */}
          <div className="border-t border-slate-100 pt-5 dark:border-white/[0.08]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Contact &amp; Website
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Phone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-3 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Website &amp; Social Links
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setWebsiteEntries((prev) => [...prev, { key: '', value: '' }]);
                      setSavedNotice(false);
                    }}
                    className="text-xs font-semibold text-primary transition hover:underline dark:text-[#22D3EE]"
                  >
                    + Add Link
                  </button>
                </div>

                {websiteEntries.length > 0 && (
                  <div className="space-y-2.5">
                    {websiteEntries.map((entry, idx) => (
                      <div key={idx} className="flex items-center gap-2.5">
                        <input
                          type="text"
                          value={entry.key}
                          onChange={(e) => {
                            const val = e.target.value;
                            setWebsiteEntries((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, key: val } : item
                              )
                            );
                            setSavedNotice(false);
                          }}
                          className="w-36 shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                        />
                        <input
                          type="url"
                          value={entry.value}
                          onChange={(e) => {
                            const val = e.target.value;
                            setWebsiteEntries((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, value: val } : item
                              )
                            );
                            setSavedNotice(false);
                          }}
                          className={INPUT_CLASS}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setWebsiteEntries((prev) =>
                              prev.filter((_, i) => i !== idx)
                            );
                            setSavedNotice(false);
                          }}
                          aria-label="Remove link"
                          className="rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Owner Information */}
          <div className="border-t border-slate-100 pt-5 dark:border-white/[0.08]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Owner Information
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Owner Name
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => {
                    setOwnerName(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Owner Phone
                </label>
                <input
                  type="tel"
                  value={ownerPhone}
                  onChange={(e) => {
                    setOwnerPhone(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Owner Email
                </label>
                <input
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => {
                    setOwnerEmail(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-white/[0.08]">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => {
                  setIsActive(e.target.checked);
                  setSavedNotice(false);
                }}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              Company active
            </label>

            <div className="flex items-center gap-2.5">
              {company && hasChanges && (
                <button
                  type="button"
                  onClick={() => {
                    populateForm(company);
                    setSavedNotice(false);
                    setError(null);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                >
                  Reset
                </button>
              )}

              {(!company || hasChanges) && (
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
                    : company
                      ? 'Save Changes'
                      : 'Create Company Profile'}
                </button>
              )}
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

export default function OrganizationCompanyPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading company profile...
        </div>
      }
    >
      <OrganizationCompanyContent />
    </Suspense>
  );
}

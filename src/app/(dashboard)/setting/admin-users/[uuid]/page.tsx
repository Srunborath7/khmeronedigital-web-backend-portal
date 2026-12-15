'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  authApi,
  type AccountRole,
  type AccountStatus,
  type AuthAccountResponse,
} from '@/services/auth';
import { roleApi, type RoleResponse } from '@/services/role';
import { ApiError } from '@/types/api.types';

const ROLE_OPTIONS: AccountRole[] = ['user', 'admin', 'super_admin'];
const STATUS_OPTIONS: AccountStatus[] = [
  'active',
  'inactive',
  'suspended',
  'pending_verification',
];

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500';

function AdminUserDetailContent() {
  const params = useParams<{ uuid: string }>();
  const accountId = params.uuid;

  const [account, setAccount] = useState<AuthAccountResponse | null>(null);
  const [roles, setRoles] = useState<RoleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [role, setRole] = useState<AccountRole>('user');
  const [roleId, setRoleId] = useState('');
  const [status, setStatus] = useState<AccountStatus>('active');
  const [isActive, setIsActive] = useState(true);
  const [isVerified, setIsVerified] = useState(true);
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      authApi.getAccount(accountId),
      roleApi.listRoles().catch(() => [] as RoleResponse[]),
    ])
      .then(([accData, rolesData]) => {
        if (!active) return;
        setAccount(accData);
        setUsername(accData.username ?? '');
        setPhoneNumber(accData.phone_number ?? '');
        setCompanyCode(accData.company_code ?? '');
        setRole(accData.role);
        setRoleId(accData.role_id ?? '');
        setStatus(accData.status);
        setIsActive(accData.is_active);
        setIsVerified(accData.is_verified);
        setRoles(rolesData);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load account.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accountId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!account) return;
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      const updated = await authApi.updateAccount(account.id, {
        username: username.trim() || null,
        phone_number: phoneNumber.trim() || null,
        role,
        role_id: roleId || null,
        status,
        is_active: isActive,
        is_verified: isVerified,
        ...(newPassword ? { new_password: newPassword } : {}),
      });
      setAccount(updated);
      setNewPassword('');
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update account.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
        Loading account...
      </div>
    );
  }

  if (!account) {
    return (
      <div className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
        <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
          {error ?? 'Account not found.'}
        </p>
        <Link
          href="/setting/admin-users"
          className="inline-flex rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Admin Users
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <Link
            href="/setting/admin-users"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-primary dark:text-slate-400 dark:hover:text-[#22D3EE]"
          >
            ← Back to Admin Users
          </Link>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            {account.username || account.email || 'Account Details'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {account.email ?? account.id}
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="self-start rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60 sm:self-auto"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {savedNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          Account updated successfully.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Email
            </label>
            <input
              type="email"
              disabled
              value={account.email ?? ''}
              className={`${INPUT_CLASS} opacity-60`}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setSavedNotice(false);
              }}
              placeholder="sok.dara"
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Phone Number
            </label>
            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => {
                setPhoneNumber(e.target.value);
                setSavedNotice(false);
              }}
              placeholder="+85512345678"
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Company Code
            </label>
            <input
              type="text"
              readOnly
              disabled
              value={companyCode}
              className={`${INPUT_CLASS} cursor-not-allowed font-mono opacity-70`}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Account Role
            </label>
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value as AccountRole);
                setSavedNotice(false);
              }}
              className={`${INPUT_CLASS} capitalize`}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              RBAC Role
            </label>
            <select
              value={roleId}
              onChange={(e) => {
                setRoleId(e.target.value);
                setSavedNotice(false);
              }}
              className={INPUT_CLASS}
            >
              <option value="">None</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as AccountStatus);
                setSavedNotice(false);
              }}
              className={`${INPUT_CLASS} capitalize`}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              New Password (optional)
            </label>
            <input
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setSavedNotice(false);
              }}
              placeholder="Leave blank to keep current password"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex items-center gap-6 pt-6">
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
              Active
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isVerified}
                onChange={(e) => {
                  setIsVerified(e.target.checked);
                  setSavedNotice(false);
                }}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              Verified
            </label>
          </div>
        </div>
      </div>
    </form>
  );
}

export default function AdminUserDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-cyan-500/15 dark:bg-[#111C35] dark:text-slate-400">
          Loading account...
        </div>
      }
    >
      <AdminUserDetailContent />
    </Suspense>
  );
}

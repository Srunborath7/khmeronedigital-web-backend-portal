'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/Select';
import { authApi } from '@/services/auth';
import { roleApi, type RoleResponse } from '@/services/role';
import { useAppStore } from '@/stores/useAppStore';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500';

export default function NewAdminUserPage() {
  const router = useRouter();
  const { currentUser } = useAppStore();

  const [roles, setRoles] = useState<RoleResponse[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const companyCode = currentUser?.CompanyCode ?? '';
  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [roleId, setRoleId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    roleApi
      .listRoles()
      .then((data) => {
        if (active) setRoles(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password || !companyCode.trim()) return;

    setSubmitting(true);
    setError(null);
    try {
      const created = await authApi.register({
        email: email.trim(),
        password,
        company_code: companyCode.trim(),
        username: username.trim() || null,
        phone_number: phoneNumber.trim() || null,
        role_id: roleId || null,
      });
      toast.success('Account created', 'The admin user account is ready.');
      router.push(`/setting/admin-users/${created.id}`);
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to create account.';
      setError(message);
      toast.error('Create failed', message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <Link
          href="/setting/admin-users"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-primary dark:text-slate-400 dark:hover:text-[#22D3EE]"
        >
          ← Back to Admin Users
        </Link>
        <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Create New Account
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Provision a new user account in your workspace and assign an RBAC role.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Account Details
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fields marked with * are required.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/setting/admin-users"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
            >
              {submitting ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Work Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@company.com"
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Password (min 8 chars) *
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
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
              Role
            </label>
            <Select
              ariaLabel="Role"
              value={roleId}
              onChange={setRoleId}
              placeholder="Default role (user)"
              options={[
                { value: '', label: 'Default role (user)' },
                ...roles.map((r) => ({ value: r.id, label: r.name })),
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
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
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+85512345678"
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </form>
    </div>
  );
}

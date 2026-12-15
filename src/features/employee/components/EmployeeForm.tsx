'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { authApi, type AuthAccountResponse } from '@/services/auth';
import { positionApi, type PositionResponse } from '@/services/position';
import type {
  EmployeeCreateRequest,
  EmployeeResponse,
  EmployeeStatus,
  EmploymentType,
  Gender,
} from '@/services/employee';

const GENDER_OPTIONS: Gender[] = ['male', 'female', 'other'];
const EMPLOYMENT_TYPES: EmploymentType[] = [
  'full_time',
  'part_time',
  'contract',
  'intern',
];
const STATUS_OPTIONS: EmployeeStatus[] = [
  'active',
  'on_leave',
  'probation',
  'terminated',
  'resigned',
];

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

interface EmployeeFormProps {
  mode: 'create' | 'edit';
  initialData?: EmployeeResponse;
  submitting: boolean;
  error: string | null;
  onSubmit: (payload: EmployeeCreateRequest & { is_active?: boolean }) => Promise<void>;
}

export function EmployeeForm({
  mode,
  initialData,
  submitting,
  error,
  onSubmit,
}: EmployeeFormProps) {
  const [authAccountId, setAuthAccountId] = useState(
    initialData?.auth_account_id ?? ''
  );
  const [accounts, setAccounts] = useState<AuthAccountResponse[]>([]);
  const [positions, setPositions] = useState<PositionResponse[]>([]);
  const [firstName, setFirstName] = useState(initialData?.first_name ?? '');
  const [lastName, setLastName] = useState(initialData?.last_name ?? '');
  const [email, setEmail] = useState(initialData?.email ?? '');
  const [phoneNumber, setPhoneNumber] = useState(initialData?.phone_number ?? '');
  const [gender, setGender] = useState<Gender | ''>(initialData?.gender ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(initialData?.date_of_birth ?? '');
  const [hireDate, setHireDate] = useState(
    initialData?.hire_date ?? new Date().toISOString().slice(0, 10)
  );
  const [positionId, setPositionId] = useState(initialData?.position_id ?? '');
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    initialData?.employment_type ?? 'full_time'
  );
  const [status, setStatus] = useState<EmployeeStatus>(
    initialData?.status ?? 'active'
  );
  const [address, setAddress] = useState(initialData?.address ?? '');
  const [isActive, setIsActive] = useState(initialData?.is_active ?? true);

  useEffect(() => {
    let active = true;
    authApi
      .listAccounts()
      .then((data) => {
        if (active) setAccounts(data);
      })
      .catch(() => {
        // Optional field: ignore if account list is unavailable
      });
    positionApi
      .list({ is_active: true })
      .then((res) => {
        if (active) setPositions(res.data ?? []);
      })
      .catch(() => {
        // Optional field: ignore if positions list is unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onSubmit({
      auth_account_id: authAccountId || null,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim(),
      phone_number: phoneNumber.trim() || null,
      gender: gender || null,
      date_of_birth: dateOfBirth || null,
      hire_date: hireDate,
      position_id: positionId || null,
      employment_type: employmentType,
      status,
      address: address.trim() || null,
      ...(mode === 'edit' ? { is_active: isActive } : {}),
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]"
    >
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            First Name *
          </label>
          <input
            type="text"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="Sok"
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Last Name *
          </label>
          <input
            type="text"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Dara"
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Work Email *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="sok.dara@company.com"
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

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Gender
          </label>
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value as Gender | '')}
            className={`${INPUT_CLASS} capitalize`}
          >
            <option value="">Not specified</option>
            {GENDER_OPTIONS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Date of Birth
          </label>
          <input
            type="date"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Hire Date *
          </label>
          <input
            type="date"
            required
            value={hireDate}
            onChange={(e) => setHireDate(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Position
          </label>
          <select
            value={positionId}
            onChange={(e) => setPositionId(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">Select position</option>
            {positions.map((pos) => (
              <option key={pos.id} value={pos.id}>
                {pos.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Employment Type
          </label>
          <select
            value={employmentType}
            onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
            className={`${INPUT_CLASS} capitalize`}
          >
            {EMPLOYMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, ' ')}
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
            onChange={(e) => setStatus(e.target.value as EmployeeStatus)}
            className={`${INPUT_CLASS} capitalize`}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Linked Auth Account (optional)
          </label>
          <select
            value={authAccountId}
            onChange={(e) => setAuthAccountId(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">Not linked</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.email ?? acc.username ?? acc.id} ({acc.role})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Address
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Phnom Penh, Cambodia"
            className={INPUT_CLASS}
          />
        </div>

        {mode === 'edit' && (
          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
            Account active
          </label>
        )}
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-white/[0.08]">
        <Link
          href="/employee"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
        >
          {submitting
            ? 'Saving...'
            : mode === 'create'
              ? 'Create Employee'
              : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}

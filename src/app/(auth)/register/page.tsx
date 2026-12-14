'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authApi, type AuthAccountResponse } from '@/services/auth';
import { ApiError } from '@/types/api.types';
import { decodeJwt, saveSession, setTenantCode } from '@/libs/session';
import {
  AlertBanner,
  EyeToggleButton,
  FieldWrapper,
  INPUT_CLASSNAME,
  SpinnerIcon,
} from '@/components/auth/AuthFormPrimitives';

type RegisterStep = 1 | 2 | 3 | 'done';

const PLANS = [
  { id: 'standard', label: 'Standard', detail: 'Core admin & team tools' },
  { id: 'pro', label: 'Pro', detail: 'Advanced analytics & RBAC' },
  { id: 'enterprise', label: 'Enterprise', detail: 'Custom SLA & multi-branch' },
] as const;

const STEP_LABELS = [
  { step: 1, title: 'Plan' },
  { step: 2, title: 'Verify OTP' },
  { step: 3, title: 'Account' },
] as const;

export default function RegisterPage() {
  const router = useRouter();

  const [step, setStep] = useState<RegisterStep>(1);

  // Step 1 state
  const [email, setEmail] = useState('');
  const [planName, setPlanName] = useState<string>('standard');

  // Step 2 state
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Step 3 state
  const [companyCode, setCompanyCode] = useState('');
  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Result & feedback state
  const [createdAccount, setCreatedAccount] = useState<AuthAccountResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  function resetAlerts() {
    setError(null);
    setNotice(null);
  }

  async function handlePlanRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetAlerts();

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError('Please enter your work email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.planRegister({
        email: trimmedEmail,
        plan_name: planName,
      });
      setEmail(res.email);
      setNotice(res.message || 'Verification OTP sent to your email.');
      setResendCooldown(60);
      setStep(2);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send verification OTP.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetAlerts();

    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.verifyOtp({
        email: email.trim().toLowerCase(),
        otp_code: cleanOtp,
      });
      setCompanyCode(res.company_code);
      setNotice(`Email verified! Your company code is ${res.company_code}.`);
      setStep(3);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid or expired OTP code.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendOtp() {
    if (resendCooldown > 0 || isResending) return;
    resetAlerts();
    setIsResending(true);
    try {
      const res = await authApi.resendOtp({ email: email.trim().toLowerCase() });
      setNotice(res.message || 'A new OTP has been sent to your email.');
      setResendCooldown(60);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend OTP.');
    } finally {
      setIsResending(false);
    }
  }

  async function handleAccountRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetAlerts();

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedCompanyCode = companyCode.trim();
    const trimmedUsername = username.trim();
    const trimmedPhone = phoneNumber.trim();

    if (!trimmedEmail) {
      setError('Email is required.');
      return;
    }
    if (trimmedCompanyCode.length < 6) {
      setError('Company code must be at least 6 characters.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const account = await authApi.register({
        email: trimmedEmail,
        password,
        company_code: trimmedCompanyCode,
        username: trimmedUsername || null,
        phone_number: trimmedPhone || null,
      });
      setCreatedAccount(account);
      setNotice('Your admin account has been created.');
      setStep('done');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed. Please check your details.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAutoSignIn() {
    resetAlerts();
    setIsSubmitting(true);
    try {
      const tokens = await authApi.login({
        email: email.trim().toLowerCase(),
        password,
      });
      saveSession(tokens.access_token, tokens.refresh_token);
      const claims = decodeJwt(tokens.access_token);
      setTenantCode(claims?.company_code ?? claims?.tenant_code ?? createdAccount?.company_code ?? null);
      router.push('/');
      router.refresh();
    } catch {
      router.push('/login');
    } finally {
      setIsSubmitting(false);
    }
  }

  const activeStepNumber = step === 'done' ? 4 : step;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xl shadow-slate-200/50 sm:p-9 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-none">
      {/* Header */}
      <div className="mb-6 space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Create Admin Account
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Set up your organization plan, verify your email, and launch your workspace.
        </p>
      </div>

      {/* Stepper */}
      <nav aria-label="Registration progress" className="mb-6">
        <ol className="grid grid-cols-3 gap-2">
          {STEP_LABELS.map((item) => {
            const isComplete = activeStepNumber > item.step;
            const isCurrent = activeStepNumber === item.step;
            return (
              <li
                key={item.step}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  isCurrent
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-300'
                    : isComplete
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-500'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                    isCurrent
                      ? 'bg-indigo-600 text-white'
                      : isComplete
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {isComplete ? '✓' : item.step}
                </span>
                <span className="truncate">{item.title}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Alerts */}
      <div className="space-y-3">
        {notice && <AlertBanner variant="success" message={notice} />}
        {error && <AlertBanner variant="error" message={error} />}
      </div>

      {/* Step 1: Plan & Email */}
      {step === 1 && (
        <form onSubmit={handlePlanRegister} className="mt-5 space-y-5" noValidate>
          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-700 dark:text-zinc-200">
              Select Workspace Plan
            </span>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {PLANS.map((plan) => {
                const selected = planName === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setPlanName(plan.id)}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/15 dark:border-indigo-400 dark:bg-indigo-950/40'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {plan.label}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">
                      {plan.detail}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <FieldWrapper id="reg-email" label="Work Email">
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@company.com"
              className={INPUT_CLASSNAME}
            />
          </FieldWrapper>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all hover:bg-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <SpinnerIcon />
                <span>Sending OTP...</span>
              </>
            ) : (
              <span>Continue &amp; Send OTP</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              resetAlerts();
              setStep(3);
            }}
            className="w-full text-center text-xs font-medium text-slate-500 transition-colors hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400"
          >
            Already have a verified company code? Skip to account setup
          </button>
        </form>
      )}

      {/* Step 2: Verify OTP */}
      {step === 2 && (
        <form onSubmit={handleVerifyOtp} className="mt-5 space-y-5" noValidate>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
            Sent a 6-digit code to <strong className="font-semibold">{email}</strong>.{' '}
            <button
              type="button"
              onClick={() => {
                resetAlerts();
                setStep(1);
              }}
              className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Change
            </button>
          </div>

          <FieldWrapper
            id="reg-otp"
            label="Verification Code"
            hint="Check your inbox for the 6-digit numeric OTP."
          >
            <input
              id="reg-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className={`${INPUT_CLASSNAME} text-center font-mono text-lg tracking-[0.45em]`}
            />
          </FieldWrapper>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all hover:bg-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <SpinnerIcon />
                <span>Verifying...</span>
              </>
            ) : (
              <span>Verify OTP</span>
            )}
          </button>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>Didn&apos;t receive the code?</span>
            <button
              type="button"
              disabled={resendCooldown > 0 || isResending}
              onClick={handleResendOtp}
              className="font-semibold text-indigo-600 transition-colors hover:text-indigo-500 disabled:cursor-not-allowed disabled:text-slate-400 dark:text-indigo-400"
            >
              {isResending
                ? 'Sending...'
                : resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : 'Resend OTP'}
            </button>
          </div>
        </form>
      )}

      {/* Step 3: Account Details */}
      {step === 3 && (
        <form onSubmit={handleAccountRegister} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldWrapper id="reg-final-email" label="Work Email">
              <input
                id="reg-final-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@company.com"
                className={INPUT_CLASSNAME}
              />
            </FieldWrapper>

            <FieldWrapper id="reg-company-code" label="Company Code">
              <input
                id="reg-company-code"
                type="text"
                required
                value={companyCode}
                onChange={(e) => setCompanyCode(e.target.value)}
                placeholder="e.g. 123456"
                className={`${INPUT_CLASSNAME} font-mono`}
              />
            </FieldWrapper>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldWrapper id="reg-username" label="Username" optional>
              <input
                id="reg-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="john.admin"
                className={INPUT_CLASSNAME}
              />
            </FieldWrapper>

            <FieldWrapper id="reg-phone" label="Phone Number" optional>
              <input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+85512345678"
                className={INPUT_CLASSNAME}
              />
            </FieldWrapper>
          </div>

          <FieldWrapper
            id="reg-password"
            label="Password"
            hint="Minimum 8 characters."
          >
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className={`${INPUT_CLASSNAME} pr-10`}
              />
              <EyeToggleButton
                visible={showPassword}
                onToggle={() => setShowPassword((prev) => !prev)}
              />
            </div>
          </FieldWrapper>

          <FieldWrapper id="reg-confirm-password" label="Confirm Password">
            <input
              id="reg-confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className={INPUT_CLASSNAME}
            />
          </FieldWrapper>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all hover:bg-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <SpinnerIcon />
                <span>Creating account...</span>
              </>
            ) : (
              <span>Complete Registration</span>
            )}
          </button>
        </form>
      )}

      {/* Done State */}
      {step === 'done' && (
        <div className="mt-5 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-950">
            <dl className="space-y-2">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-zinc-400">Email</dt>
                <dd className="font-medium text-slate-900 dark:text-white">
                  {createdAccount?.email ?? email}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-zinc-400">Company Code</dt>
                <dd className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {createdAccount?.company_code ?? companyCode}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-zinc-400">Role</dt>
                <dd className="capitalize text-slate-900 dark:text-white">
                  {createdAccount?.role?.replace('_', ' ') ?? 'admin'}
                </dd>
              </div>
            </dl>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleAutoSignIn}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all hover:bg-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <SpinnerIcon />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign in &amp; Open Portal</span>
            )}
          </button>
        </div>
      )}

      <div className="mt-7 border-t border-slate-100 pt-5 text-center text-sm text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
        Already have an account?{' '}
        <Link
          href="/login"
          className="font-semibold text-indigo-600 transition-colors hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authApi } from '@/services/auth';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';
import {
  decodeJwt,
  saveSession,
  setTenantCode,
  takeSessionEndedMessage,
} from '@/libs/session';
import {
  AlertBanner,
  EyeToggleButton,
  FieldWrapper,
  INPUT_CLASSNAME,
  SpinnerIcon,
} from '@/components/auth/AuthFormPrimitives';

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    const endedMessage = takeSessionEndedMessage();
    if (!endedMessage) return;
    const id = requestAnimationFrame(() => setSessionNotice(endedMessage));
    return () => cancelAnimationFrame(id);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your work email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const tokens = await authApi.login({
        email: trimmedEmail,
        password,
      });

      saveSession(tokens.access_token, tokens.refresh_token);
      const claims = decodeJwt(tokens.access_token);
      setTenantCode(claims?.company_code ?? claims?.tenant_code ?? null);

      toast.success('Signed in', 'Welcome back to KhmerOneDigital');
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unable to sign in right now. Please try again.';
      setError(message);
      toast.error('Sign in failed', message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xl shadow-slate-200/50 sm:p-9 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-none">
      <div className="mb-7 space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Sign in to Admin Portal
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Enter your credentials to access your organization workspace.
        </p>
      </div>

      <div className="space-y-4">
        {sessionNotice && <AlertBanner variant="info" message={sessionNotice} />}
        {error && <AlertBanner variant="error" message={error} />}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
        <FieldWrapper id="login-email" label="Work Email">
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@company.com"
            className={INPUT_CLASSNAME}
          />
        </FieldWrapper>

        <FieldWrapper id="login-password" label="Password">
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={`${INPUT_CLASSNAME} pr-10`}
            />
            <EyeToggleButton
              visible={showPassword}
              onToggle={() => setShowPassword((prev) => !prev)}
            />
          </div>
        </FieldWrapper>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all hover:bg-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <SpinnerIcon />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign in</span>
          )}
        </button>
      </form>

      <div className="mt-7 border-t border-slate-100 pt-5 text-center text-sm text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
        New organization?{' '}
        <Link
          href="/register"
          className="font-semibold text-indigo-600 transition-colors hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
        >
          Register workspace
        </Link>
      </div>
    </div>
  );
}

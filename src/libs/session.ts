'use client';

import type { AuthUser } from '@/types/auth.types';

/**
 * Client-side session handling.
 *
 * Tokens live in localStorage; a lightweight `auth-token` cookie is mirrored so
 * the edge proxy (`src/proxy.ts`) can gate protected routes without reading
 * localStorage. The granted permissions are encoded inside the access-token JWT
 * by the auth service, so we decode it locally rather than calling an endpoint.
 *
 * The cookie holds only a presence marker ("1"), NOT the JWT itself: the proxy
 * only checks that the cookie exists, and the real bearer token is read from
 * localStorage. Storing the whole token here used to overflow the browser's
 * ~4KB per-cookie limit once a role carried many permissions (e.g. Super Admin),
 * which silently dropped the cookie and bounced the user between /login and
 * /dashboard in an endless redirect loop.
 */
const ACCESS_KEY = 'fp_access_token';
const REFRESH_KEY = 'fp_refresh_token';
const TENANT_CODE_KEY = 'fp_tenant_code';
const COOKIE_NAME = 'auth-token';
// The proxy only checks the cookie exists; keep it tiny so a large JWT (many
// permissions) can never overflow the browser's per-cookie size limit.
const COOKIE_PRESENCE_VALUE = '1';

export interface JwtPayload {
  sub: string;
  email?: string;
  role?: string;
  role_id?: number;
  permissions?: string[];
  full_name?: string;
  company_code?: string | null;
  tenant_code?: string;
  exp?: number;
}

/** Raw claims as minted: permissions may arrive packed in `perms_z`. */
interface RawJwtPayload extends JwtPayload {
  perms_z?: string;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(segment.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

export function decodeJwt(token: string): JwtPayload | null {
  try {
    const [, payloadSegment] = token.split('.');
    if (!payloadSegment) return null;
    const payload = decodeBase64UrlJson<RawJwtPayload>(payloadSegment);
    delete payload.perms_z;
    return payload;
  } catch {
    return null;
  }
}

export function isExpired(payload: JwtPayload | null): boolean {
  if (!payload?.exp) return false;
  return payload.exp * 1000 <= Date.now();
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function getTenantCode(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TENANT_CODE_KEY);
}

export function setTenantCode(tenantCode: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  if (tenantCode) localStorage.setItem(TENANT_CODE_KEY, tenantCode);
  else localStorage.removeItem(TENANT_CODE_KEY);
}

export function saveSession(accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCESS_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
  document.cookie = `${COOKIE_NAME}=${COOKIE_PRESENCE_VALUE}; path=/; max-age=604800; SameSite=Lax`;
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(TENANT_CODE_KEY);
  document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

/**
 * Fired when the server refuses a signed-in user's token — the session expired,
 * or the gateway shut the user's company out (deleted, suspended). The
 * dashboard's AuthHydrator listens and sends the user back to /login.
 */
export const SESSION_ENDED_EVENT = 'fp:session-ended';
const SESSION_ENDED_MESSAGE_KEY = 'fp_session_ended_message';

export function endSession(message?: string): void {
  if (typeof window === 'undefined') return;
  clearSession();
  try {
    if (message) sessionStorage.setItem(SESSION_ENDED_MESSAGE_KEY, message);
  } catch {
    // sessionStorage unavailable; the login page simply shows no reason.
  }
  window.dispatchEvent(new CustomEvent(SESSION_ENDED_EVENT));
}

/** The reason the last session was ended, read once by the login page. */
export function takeSessionEndedMessage(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const message = sessionStorage.getItem(SESSION_ENDED_MESSAGE_KEY);
    sessionStorage.removeItem(SESSION_ENDED_MESSAGE_KEY);
    return message;
  } catch {
    return null;
  }
}

/**
 * Build an AuthUser from the access-token payload. Email is not present in the
 * JWT, so callers should enrich it from `/auths/me` when available.
 */
export function userFromToken(token: string): AuthUser | null {
  const payload = decodeJwt(token);
  if (!payload || isExpired(payload)) return null;
  return {
    id: payload.sub,
    name: payload.full_name ?? '',
    email: '',
    role: payload.role ?? '',
    roleId: payload.role_id,
    permissions: payload.permissions ?? [],
  };
}

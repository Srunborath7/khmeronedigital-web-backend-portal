import { ApiError } from '@/types/api.types';
import { readStoredLocale } from '@/libs/i18n';
import {
  decodeJwt,
  endSession,
  getAccessToken,
  getRefreshToken,
  saveSession,
} from '@/libs/session';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000'
).replace(/\/+$/, '');

export interface HttpRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Attach Bearer access token if available. Defaults to true. */
  auth?: boolean;
  /** Skip automatic 401 token refresh retry. */
  skipRefresh?: boolean;
}

interface ValidationErrorItem {
  loc?: Array<string | number>;
  msg?: string;
}

function parseErrorPayload(
  status: number,
  payload: unknown
): { code: string; message: string; details?: Record<string, string[]> } {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;

    if (typeof record.detail === 'string') {
      return {
        code: typeof record.code === 'string' ? record.code : `HTTP_${status}`,
        message: record.detail,
      };
    }

    if (Array.isArray(record.detail)) {
      const details: Record<string, string[]> = {};
      const messages: string[] = [];

      for (const item of record.detail as ValidationErrorItem[]) {
        const msg = item.msg ?? 'Invalid value';
        const field = item.loc?.length
          ? String(item.loc[item.loc.length - 1])
          : 'non_field';
        details[field] = [...(details[field] ?? []), msg];
        messages.push(field !== 'non_field' ? `${field}: ${msg}` : msg);
      }

      return {
        code: 'VALIDATION_ERROR',
        message: messages[0] ?? 'Validation failed.',
        details,
      };
    }

    if (typeof record.message === 'string') {
      return {
        code: typeof record.code === 'string' ? record.code : `HTTP_${status}`,
        message: record.message,
      };
    }
  }

  return {
    code: `HTTP_${status}`,
    message: `Request failed with status ${status}.`,
  };
}

let refreshPromise: Promise<string | null> | null = null;

function isExpiringSoon(token: string, bufferMs = 60_000): boolean {
  const payload = decodeJwt(token);
  if (!payload?.exp) return false;
  return payload.exp * 1000 <= Date.now() + bufferMs;
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (!response.ok) return null;

      const data = (await response.json()) as {
        access_token: string;
        refresh_token: string;
      };
      saveSession(data.access_token, data.refresh_token);
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function buildUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export async function httpRequest<T>(
  path: string,
  options: HttpRequestOptions = {}
): Promise<T> {
  const {
    body,
    headers: customHeaders,
    auth = true,
    skipRefresh = false,
    ...rest
  } = options;

  const headers = new Headers(customHeaders);
  if (!headers.has('X-Language')) {
    headers.set('X-Language', readStoredLocale());
  }
  if (body !== undefined && !(body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (auth) {
    let token = getAccessToken();
    if ((!token || isExpiringSoon(token)) && !skipRefresh) {
      const refreshed = await refreshAccessToken();
      if (refreshed) token = refreshed;
    }
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const serializedBody =
    body === undefined
      ? undefined
      : body instanceof FormData || typeof body === 'string'
        ? body
        : JSON.stringify(body);

  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      ...rest,
      headers,
      body: serializedBody,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the server. Please check your connection and try again.'
    );
  }

  if (response.status === 401 && auth && !skipRefresh) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      headers.set('Authorization', `Bearer ${newAccessToken}`);
      return httpRequest<T>(path, {
        ...options,
        headers,
        skipRefresh: true,
      });
    }
    endSession('Your session has expired. Please sign in again.');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    const parsed = parseErrorPayload(response.status, payload);
    throw new ApiError(response.status, parsed.code, parsed.message, parsed.details);
  }

  return payload as T;
}

export const http = {
  get: <T>(path: string, options?: Omit<HttpRequestOptions, 'method' | 'body'>) =>
    httpRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'method' | 'body'>) =>
    httpRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'method' | 'body'>) =>
    httpRequest<T>(path, { ...options, method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'method' | 'body'>) =>
    httpRequest<T>(path, { ...options, method: 'PUT', body }),
  delete: <T>(path: string, options?: Omit<HttpRequestOptions, 'method'>) =>
    httpRequest<T>(path, { ...options, method: 'DELETE' }),
};

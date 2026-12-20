import type { Tokens } from '@/types/api';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';

export const WS_BASE_URL =
  import.meta.env.VITE_WS_BASE_URL || 'ws://127.0.0.1:8000';

const ACCESS_KEY = 'carlelo_access_token';
const REFRESH_KEY = 'carlelo_refresh_token';

export function getStoredTokens(): Tokens | null {
  const access = localStorage.getItem(ACCESS_KEY);
  const refresh = localStorage.getItem(REFRESH_KEY);
  if (!access || !refresh) return null;
  return { access, refresh };
}

export function setStoredTokens(tokens: Tokens | null) {
  if (!tokens) {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    return;
  }
  localStorage.setItem(ACCESS_KEY, tokens.access);
  localStorage.setItem(REFRESH_KEY, tokens.refresh);
}

export class ApiError extends Error {
  status: number;
  code?: string;
  reasons?: string[];
  raw: unknown;

  constructor(message: string, status: number, raw: unknown, code?: string, reasons?: string[]) {
    super(message);
    this.status = status;
    this.raw = raw;
    this.code = code;
    this.reasons = reasons;
  }
}

export function extractApiError(payload: any, fallback = 'Something went wrong. Please try again.'): {
  message: string;
  code?: string;
  reasons?: string[];
} {
  if (!payload || typeof payload !== 'object') {
    return { message: fallback };
  }
  if (payload.code === 'PII_BLOCKED') {
    return {
      message: payload.detail || 'Sharing contact or address details is blocked before deal confirmation.',
      code: 'PII_BLOCKED',
      reasons: Array.isArray(payload.reasons) ? payload.reasons : [],
    };
  }
  if (typeof payload.detail === 'string') {
    return { message: payload.detail, code: payload.code };
  }
  const errObj = payload.errors && typeof payload.errors === 'object' ? payload.errors : payload;
  if (typeof errObj.detail === 'string') {
    return { message: errObj.detail, code: errObj.code };
  }
  const messages: string[] = [];
  for (const [key, val] of Object.entries(errObj)) {
    if (key === 'success' || key === 'status_code') continue;
    if (Array.isArray(val)) {
      messages.push(`${key}: ${val.join(', ')}`);
    } else if (typeof val === 'string') {
      messages.push(key === 'non_field_errors' ? val : `${key}: ${val}`);
    } else if (val && typeof val === 'object') {
      messages.push(`${key}: ${JSON.stringify(val)}`);
    }
  }
  return { message: messages.join(' | ') || fallback };
}

let refreshPromise: Promise<Tokens | null> | null = null;

async function refreshAccessToken(): Promise<Tokens | null> {
  if (refreshPromise) return refreshPromise;
  const current = getStoredTokens();
  if (!current?.refresh) return null;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: current.refresh }),
      });
      if (!res.ok) {
        setStoredTokens(null);
        return null;
      }
      const data = await res.json();
      const nextTokens: Tokens = {
        access: data.access,
        refresh: data.refresh || current.refresh,
      };
      setStoredTokens(nextTokens);
      return nextTokens;
    } catch {
      setStoredTokens(null);
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit & { auth?: boolean; skipRefresh?: boolean } = {}
): Promise<T> {
  const { auth = true, skipRefresh = false, headers: customHeaders, body, ...rest } = options;
  const headers = new Headers(customHeaders || {});

  if (!(body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const tokens = getStoredTokens();
  if (auth && tokens?.access) {
    headers.set('Authorization', `Bearer ${tokens.access}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers,
    body,
  });

  if (response.status === 401 && auth && !skipRefresh && tokens?.refresh) {
    const newTokens = await refreshAccessToken();
    if (newTokens?.access) {
      headers.set('Authorization', `Bearer ${newTokens.access}`);
      const retry = await fetch(`${API_BASE_URL}${path}`, { ...rest, headers, body });
      if (retry.status === 204) return undefined as T;
      const retryData = await retry.json().catch(() => ({}));
      if (!retry.ok) {
        const parsed = extractApiError(retryData);
        throw new ApiError(parsed.message, retry.status, retryData, parsed.code, parsed.reasons);
      }
      return retryData as T;
    }
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const parsed = extractApiError(data, `Request failed (${response.status})`);
    throw new ApiError(parsed.message, response.status, data, parsed.code, parsed.reasons);
  }

  return data as T;
}

// In-memory Bearer token management (never persisted to localStorage or sessionStorage)
let sessionToken: string | null = null;
let unauthorizedHandler: ((code?: string) => void) | null = null;

const rawBase = ((import.meta as any).env?.VITE_API_BASE_URL || '/api').trim();
export const API_BASE_URL = rawBase.endsWith('/') ? rawBase.slice(0, -1) : rawBase;

export function setSessionToken(token: string | null) {
  sessionToken = token;
}

export function getSessionToken(): string | null {
  return sessionToken;
}

export function setUnauthorizedHandler(handler: ((code?: string) => void) | null) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ApiRequestOptions {
  method?: string;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
  idempotencyKey?: string;
  retries?: number;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      throw new ApiError('Request cancelled.', 0, 'REQUEST_ABORTED');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new ApiError(
        externalSignal?.aborted ? 'Request cancelled.' : 'Request timed out. Please try again.',
        408,
        externalSignal?.aborted ? 'REQUEST_ABORTED' : 'REQUEST_TIMEOUT'
      );
    }
    throw new ApiError('Unable to reach the PPLA institutional server.', 0, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function apiRequest<T = any>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {};
  if (sessionToken) {
    headers['Authorization'] = `Bearer ${sessionToken}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  const timeoutMs = options.timeoutMs ?? 15000;
  const maxAttempts = method === 'GET' ? Math.max(1, (options.retries ?? 1) + 1) : 1;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          method,
          headers,
          body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        },
        timeoutMs,
        options.signal
      );

      const text = await res.text();
      let data: any = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = { error: text || 'Unexpected response format' };
      }

      if (!res.ok) {
        if (res.status === 401 && sessionToken && !normalizedPath.startsWith('/auth/login')) {
          sessionToken = null;
          unauthorizedHandler?.(data?.code);
        }
        throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data?.code);
      }
      return data as T;
    } catch (err: any) {
      lastError = err;
      const isRetryableNetwork =
        method === 'GET' &&
        attempt < maxAttempts &&
        err instanceof ApiError &&
        (err.code === 'NETWORK_ERROR' || err.code === 'REQUEST_TIMEOUT');
      if (!isRetryableNetwork) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    }
  }

  throw lastError;
}

export async function downloadAuthenticatedFile(path: string, filename: string): Promise<void> {
  const headers: Record<string, string> = {};
  if (sessionToken) {
    headers['Authorization'] = `Bearer ${sessionToken}`;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const res = await fetchWithTimeout(`${API_BASE_URL}${normalizedPath}`, { method: 'GET', headers }, 20000);
  if (!res.ok) {
    const text = await res.text();
    let msg = `Download failed (${res.status})`;
    try {
      const parsed = JSON.parse(text);
      if (parsed?.error) msg = parsed.error;
    } catch {
      // ignore
    }
    throw new ApiError(msg, res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function formatPhp(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '—';
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
  }).format(Number(amount));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Pending configuration';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}

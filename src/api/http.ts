/**
 * Fetch wrapper for the Joomla Web Services API (spec §4.13.8.3).
 *
 * - Base URL from VITE_API_BASE, 10 s timeout, JSON:API Accept header.
 * - Every failure becomes an ApiError with a `kind` the views can render
 *   (offline | timeout | http4xx | http5xx | parse).
 * - Never logs request bodies or headers (device secret, tokens, push tokens).
 */

export type ApiErrorKind = 'offline' | 'timeout' | 'http4xx' | 'http5xx' | 'parse';

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    readonly status = 0,
    /** Error code from the API body (e.g. "rate_limited", "invalid_secret"). */
    readonly code = '',
    /** Seconds to wait (429 Retry-After). */
    readonly retryAfter: number | null = null,
    message = '',
  ) {
    super(message || kind);
    this.name = 'ApiError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }
}

export type Query = Record<string, string | number | boolean | undefined | Record<string, string | number | undefined>>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  query?: Query;
  body?: unknown;
  headers?: Record<string, string>;
  /** Milliseconds, default 10 000. */
  timeout?: number;
  signal?: AbortSignal;
}

export interface ApiResponse<T> {
  status: number;
  data: T;
  headers: Headers;
}

export const DEFAULT_TIMEOUT = 10_000;

export function apiBase(): string {
  const base = import.meta.env.VITE_API_BASE as string | undefined;
  if (!base) {
    throw new Error('VITE_API_BASE is not set');
  }
  return base.endsWith('/') ? base : `${base}/`;
}

/** Builds the URL; nested objects become bracket params (page[offset]=20, filter[team]=3). */
export function buildUrl(path: string, query: Query = {}): string {
  const url = new URL(path.replace(/^\//, ''), apiBase());
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (typeof value === 'object') {
      for (const [sub, subValue] of Object.entries(value)) {
        if (subValue !== undefined) url.searchParams.set(`${key}[${sub}]`, String(subValue));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function errorFromResponse(res: Response): Promise<ApiError> {
  let code = '';
  let title = '';
  try {
    const body = (await res.json()) as { errors?: { code?: string; title?: string }[] };
    code = body.errors?.[0]?.code ?? '';
    title = body.errors?.[0]?.title ?? '';
  } catch {
    // Body is not JSON: keep the status only.
  }
  const retry = Number.parseInt(res.headers.get('Retry-After') ?? '', 10);
  const kind: ApiErrorKind = res.status >= 500 ? 'http5xx' : 'http4xx';
  return new ApiError(kind, res.status, code, Number.isFinite(retry) ? retry : null, title);
}

export async function request<T = unknown>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  if (isOffline()) {
    throw new ApiError('offline');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeout ?? DEFAULT_TIMEOUT);
  const onAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onAbort, { once: true });

  const headers: Record<string, string> = { Accept: 'application/vnd.api+json', ...options.headers };
  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: controller.signal,
      credentials: 'omit',
    });
  } catch (e) {
    if (timedOut) throw new ApiError('timeout');
    if (options.signal?.aborted) throw e;
    // fetch only rejects for network failures (offline, DNS, TLS, CORS).
    throw new ApiError('offline');
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onAbort);
  }

  if (!res.ok) {
    throw await errorFromResponse(res);
  }

  if (res.status === 204) {
    return { status: 204, data: undefined as T, headers: res.headers };
  }

  try {
    return { status: res.status, data: (await res.json()) as T, headers: res.headers };
  } catch {
    throw new ApiError('parse', res.status);
  }
}

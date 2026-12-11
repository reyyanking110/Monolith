const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export interface ApiErrorPayload {
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
  retryAfterSeconds?: number;
  email?: string;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fieldErrors?: Record<string, string[]>;
  public readonly retryAfterSeconds?: number;
  public readonly email?: string;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = payload.code;
    this.fieldErrors = payload.fieldErrors;
    this.retryAfterSeconds = payload.retryAfterSeconds;
    this.email = payload.email;
  }
}

let inMemoryCsrfToken: string | null = null;
let csrfPromise: Promise<string> | null = null;

export async function ensureCsrfToken(forceRefresh = false): Promise<string> {
  if (inMemoryCsrfToken && !forceRefresh) {
    return inMemoryCsrfToken;
  }
  if (csrfPromise && !forceRefresh) {
    return csrfPromise;
  }

  csrfPromise = (async () => {
    const res = await fetch(`${API_BASE}/api/auth/csrf`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });

    const json = (await res.json().catch(() => null)) as {
      data?: { csrfToken?: string };
      error?: ApiErrorPayload;
    } | null;

    if (!res.ok || !json?.data?.csrfToken) {
      throw new ApiError(
        res.status || 500,
        json?.error ?? {
          code: 'CSRF_INIT_FAILED',
          message: 'Unable to initialize security session.',
        },
      );
    }

    inMemoryCsrfToken = json.data.csrfToken;
    return inMemoryCsrfToken;
  })();

  try {
    return await csrfPromise;
  } finally {
    csrfPromise = null;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    retryOnCsrf?: boolean;
  } = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const isMutation = method !== 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (isMutation) {
    headers['X-CSRF-Token'] = await ensureCsrfToken(false);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: 'include',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const payload = (await response.json().catch(() => null)) as {
    success?: boolean;
    message?: string;
    data?: T;
    error?: ApiErrorPayload;
  } | null;

  if (!response.ok) {
    const errCode = payload?.error?.code;
    if (
      response.status === 403 &&
      (errCode === 'CSRF_TOKEN_MISSING' || errCode === 'CSRF_TOKEN_INVALID') &&
      options.retryOnCsrf !== false
    ) {
      inMemoryCsrfToken = null;
      await ensureCsrfToken(true);
      return apiRequest<T>(path, { ...options, retryOnCsrf: false });
    }

    throw new ApiError(
      response.status,
      payload?.error ?? {
        code: 'REQUEST_FAILED',
        message: 'Request failed. Please try again.',
      },
    );
  }

  return payload as unknown as T;
}

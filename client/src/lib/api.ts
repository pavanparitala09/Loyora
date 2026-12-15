export interface ApiErrorPayload {
  code?: string;
  message: string;
  details?: unknown;
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const TOKEN_STORAGE_KEY = 'fv_access_token';
const BUSINESS_STORAGE_KEY = 'fv_active_business_id';
const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export function getAccessToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAccessToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function getActiveBusinessId(): string | null {
  return localStorage.getItem(BUSINESS_STORAGE_KEY);
}

export function setActiveBusinessId(id: string | null): void {
  if (id) {
    localStorage.setItem(BUSINESS_STORAGE_KEY, id);
  } else {
    localStorage.removeItem(BUSINESS_STORAGE_KEY);
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAccessToken();
  const businessId = getActiveBusinessId();
  const headers = new Headers(options.headers);

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (businessId && !headers.has('x-business-id')) {
    headers.set('x-business-id', businessId);
  }

  const apiPath = path.startsWith('/api') ? path : `/api${path}`;
  const url = API_BASE_URL ? `${API_BASE_URL}${apiPath}` : apiPath;

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success === false) {
    const err = payload?.error as ApiErrorPayload | undefined;
    throw new ApiClientError(
      response.status,
      err?.message ?? response.statusText ?? 'Request failed',
      err?.code ?? 'API_ERROR',
      err?.details,
    );
  }

  return (payload?.data !== undefined ? payload.data : payload) as T;
}

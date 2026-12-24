const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

let accessToken = null;
let refreshPromise = null;
let onAuthFailure = null;

export function setAccessToken(token) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function setAuthFailureHandler(handler) {
  onAuthFailure = handler;
}

export class ApiRequestError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.details = details;
  }
}

async function parseJsonSafe(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (res) => {
        if (!res.ok) {
          setAccessToken(null);
          throw new ApiRequestError('Session expired', res.status);
        }
        const data = await res.json();
        setAccessToken(data.accessToken);
        return data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}, { retry = true } = {}) {
  const headers = new Headers(options.headers || {});
  const isFormData = options.body instanceof FormData;

  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
    body:
      !isFormData && options.body && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body,
  });

  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    try {
      await refreshSession();
      return apiRequest(path, options, { retry: false });
    } catch {
      onAuthFailure?.();
      throw new ApiRequestError('Please sign in again.', 401);
    }
  }

  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new ApiRequestError(
      data?.error || 'Request failed. Please try again.',
      res.status,
      data?.details || null
    );
  }

  return data;
}

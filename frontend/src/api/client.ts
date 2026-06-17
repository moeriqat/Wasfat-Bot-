export const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const ACCESS_KEY = "wasfat_access_token";
const REFRESH_KEY = "wasfat_refresh_token";

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY);
}

export function setTokens(access: string, refresh: string): void {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!res.ok) {
    clearTokens();
    return null;
  }
  const data: { access_token: string; refresh_token: string } = await res.json();
  setTokens(data.access_token, data.refresh_token);
  return data.access_token;
}

interface ApiFetchOptions extends RequestInit {
  /** Skip attaching the Authorization header (e.g. register, login). */
  skipAuth?: boolean;
}

/**
 * fetch() wrapper that attaches the access token and, on a 401, silently
 * exchanges the refresh token for a new one and retries once — so a 30-minute
 * access token expiry never interrupts an active chat session.
 */
export async function apiFetch(path: string, options: ApiFetchOptions = {}): Promise<Response> {
  const { skipAuth, headers: rawHeaders, ...rest } = options;
  const headers = new Headers(rawHeaders);
  headers.set("Content-Type", "application/json");

  const access = getAccessToken();
  if (access && !skipAuth) {
    headers.set("Authorization", `Bearer ${access}`);
  }

  let res = await fetch(`${API_BASE}${path}`, { ...rest, headers });

  if (res.status === 401 && access && !skipAuth) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      headers.set("Authorization", `Bearer ${newAccess}`);
      res = await fetch(`${API_BASE}${path}`, { ...rest, headers });
    }
  }

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const message = errorData.detail || `API error: ${res.status} ${res.statusText}`;
    if (res.status === 429) {
      throw new Error("Too many requests. Please try again in a few moments.");
    }
    throw new Error(message);
  }

  return res;
}

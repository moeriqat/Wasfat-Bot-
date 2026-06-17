import { API_BASE, apiFetch, clearTokens, getRefreshToken, setTokens } from "./client";
import type { TokenPair, User } from "../types";

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    return body.detail || fallback;
  } catch {
    return fallback;
  }
}

export async function register(email: string, password: string): Promise<void> {
  const res = await apiFetch("/auth/register", {
    method: "POST",
    skipAuth: true,
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(await parseError(res, "Registration failed."));
}

export async function login(email: string, password: string): Promise<User> {
  const body = new URLSearchParams({ username: email, password });

  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(await parseError(res, "Incorrect email or password."));

  const tokens: TokenPair = await res.json();
  setTokens(tokens.access_token, tokens.refresh_token);
  return me();
}

export async function me(): Promise<User> {
  const res = await apiFetch("/auth/me");
  if (!res.ok) throw new Error("Not authenticated.");
  return res.json();
}

export async function logout(): Promise<void> {
  const refreshToken = getRefreshToken();
  clearTokens();
  if (!refreshToken) return;
  await fetch(`${API_BASE}/auth/logout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  }).catch(() => {
    // Logout is best-effort client-side; tokens are already cleared locally.
  });
}

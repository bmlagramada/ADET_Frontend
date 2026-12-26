// lib/auth.ts
import { CONFIG } from "./config";
import { decodeToken } from "./token";

export const getAccessToken = (): string | null => {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem(CONFIG.STORAGE_KEYS.ACCESS_TOKEN);

  if (!token || token === "undefined" || token === "null") {
    return null;
  }
  return token;
};

/** The logged-in user, read from the access token. */
export const getCurrentUser = (): { id: number | null; username: string } => {
  const payload = decodeToken(getAccessToken());
  const user = payload?.user ?? payload;
  return {
    id: Number(user?.id ?? user?.userId ?? user?.user_id ?? user?.sub) || null,
    username: user?.username ?? "",
  };
};

export const setTokens = (accessToken?: string, refreshToken?: string): void => {
  if (typeof window === "undefined") return;

  if (accessToken && accessToken !== "undefined" && accessToken !== "null") {
    localStorage.setItem(CONFIG.STORAGE_KEYS.ACCESS_TOKEN, accessToken);
  } else {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.ACCESS_TOKEN);
  }

  if (refreshToken && refreshToken !== "undefined" && refreshToken !== "null") {
    localStorage.setItem(CONFIG.STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
  } else {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.REFRESH_TOKEN);
  }
};

export const clearTokens = (): void => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CONFIG.STORAGE_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(CONFIG.STORAGE_KEYS.REFRESH_TOKEN);
};

/**
 * Uses a full page load on purpose: Next keeps visited pages in memory, so a
 * client-side redirect would leave this user's data there for the next login.
 */
export const logout = (): void => {
  clearTokens();
  window.location.replace(CONFIG.ROUTES.LOGIN);
};

export const isAuthenticated = (): boolean => {
  return !!getAccessToken();
};
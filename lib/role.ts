import { CONFIG } from "./config";
import { getAccessToken } from "./auth";
import { decodeToken } from "./token";

/** The admin account type is saved as "landlord" in the users table. */
export const isLandlord = (role: string) => role === "landlord" || role === "admin";

/** Role stored in an access token; uses the logged-in user's token by default. */
export function getRole(token: string | null = getAccessToken()): string {
  const payload = decodeToken(token);
  return (payload?.user?.role ?? payload?.role ?? "").toLowerCase();
}

/** Admins go to /dashboard, tenants go to /tenant. */
export const homeForRole = (role: string) =>
  isLandlord(role) ? CONFIG.ROUTES.DASHBOARD : CONFIG.ROUTES.TENANT;

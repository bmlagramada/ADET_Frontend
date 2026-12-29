"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { getRole, homeForRole, isLandlord } from "@/lib/role";

type Options = {
  requireAuth: boolean;
  /** Only allow this role on the page */
  role?: "landlord" | "tenant";
};

/** Where the current user must be sent, or "" if they may stay on the page. */
function redirectFor({ requireAuth, role }: Options): string {
  if (!isAuthenticated()) return requireAuth ? CONFIG.ROUTES.LOGIN : "";

  const currentRole = getRole();
  const wrongRole = role !== undefined && (role === "landlord") !== isLandlord(currentRole);
  return !requireAuth || wrongRole ? homeForRole(currentRole) : "";
}

/** Re-check when another tab logs in or out. */
const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

/**
 * requireAuth: true  -> must be logged in, otherwise go to /login
 * requireAuth: false -> guest page (login/register); logged-in users go to their own page
 * role               -> the other role gets sent to its own page (/dashboard or /tenant)
 */
export function useAuthGuard({ requireAuth, role }: Options) {
  const router = useRouter();

  // null while server rendering, where localStorage does not exist
  const redirect = useSyncExternalStore<string | null>(
    subscribe,
    () => redirectFor({ requireAuth, role }),
    () => null
  );

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  return { isChecking: redirect !== "" };
}

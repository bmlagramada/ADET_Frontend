"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import { CONFIG } from "@/lib/config";

type Options = {
  requireAuth: boolean;
};

/** Where the current user must be sent, or "" if they may stay on the page. */
function redirectFor(requireAuth: boolean): string {
  if (isAuthenticated()) return requireAuth ? "" : CONFIG.ROUTES.DASHBOARD;
  return requireAuth ? CONFIG.ROUTES.LOGIN : "";
}

/** Re-check when another tab logs in or out. */
const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

/**
 * requireAuth: true  -> must be logged in, otherwise go to /login
 * requireAuth: false -> guest page (login/register); logged-in users go to /dashboard
 */
export function useAuthGuard({ requireAuth }: Options) {
  const router = useRouter();

  // null while server rendering, where localStorage does not exist
  const redirect = useSyncExternalStore<string | null>(
    subscribe,
    () => redirectFor(requireAuth),
    () => null
  );

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  return { isChecking: redirect !== "" };
}

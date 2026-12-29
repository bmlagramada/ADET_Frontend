"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { CONFIG } from "@/lib/config";
import { getRole, homeForRole } from "@/lib/role";

/** "/" sends users to /login, or to /dashboard (admin) or /tenant when logged in. */
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    const token = localStorage.getItem(CONFIG.STORAGE_KEYS.ACCESS_TOKEN);
    router.replace(token ? homeForRole(getRole()) : CONFIG.ROUTES.LOGIN);
  }, [router]);
  return null;
}

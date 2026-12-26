"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { CONFIG } from "@/lib/config";

/** "/" sends users to /login, or /dashboard when logged in. */
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    const token = localStorage.getItem(CONFIG.STORAGE_KEYS.ACCESS_TOKEN);
    router.replace(token ? CONFIG.ROUTES.DASHBOARD : CONFIG.ROUTES.LOGIN);
  }, [router]);
  return null;
}

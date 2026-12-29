"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { apiClient, errorMessage } from "@/lib/api";
import { setTokens } from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { getRole, homeForRole } from "@/lib/role";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserRound, LockKeyhole } from "lucide-react";

interface LoginResponse {
  accessToken: string;
  refreshToken?: string;
}

export default function LoginPage() {
  const { isChecking } = useAuthGuard({ requireAuth: false });

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (isChecking) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await apiClient<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const role = getRole(data.accessToken);
      if (!role) throw new Error("The server did not send a role for this account.");
      setTokens(data.accessToken, data.refreshToken);

      // landlord -> /dashboard, tenant -> /tenant
      // full page load so the next page starts fresh with the new token
      window.location.replace(homeForRole(role));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    "h-12 rounded-full border-none bg-white pl-14 text-sm shadow-[0_3px_12px_rgba(57,134,207,0.15)] ring-1 ring-[#DCEBFA] placeholder:text-gray-400 focus-visible:ring-2 focus-visible:ring-[#3986CF]";

  return (
    <main className="flex min-h-screen w-full overflow-hidden bg-white">
      {/* LEFT SIDE - LOGIN FORM */}
      <section className="flex w-full items-center justify-center px-8 py-12 lg:w-1/2">
        <div className="w-full max-w-[310px]">
          {/* LOGIN / SIGN UP TABS */}
          <div className="mb-12 flex items-center gap-16">
            <div className="relative pb-3 text-lg font-bold text-[#174A8B]">
              Login
              <span className="absolute bottom-0 left-0 h-[2px] w-full bg-[#174A8B]" />
            </div>
            <Link
              href={CONFIG.ROUTES.REGISTER}
              className="pb-3 text-lg font-medium text-gray-300 transition hover:text-[#174A8B]"
            >
              Sign up
            </Link>
          </div>

          <form onSubmit={handleLogin} className="space-y-8">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">{error}</div>
            )}

            {/* USERNAME */}
            <div className="relative">
              <UserRound size={19} className="absolute left-5 top-1/2 z-10 -translate-y-1/2 text-[#174A8B]" />
              <Input
                id="username"
                type="text"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className={inputCls}
              />
            </div>

            {/* PASSWORD */}
            <div className="relative">
              <LockKeyhole size={19} className="absolute left-5 top-1/2 z-10 -translate-y-1/2 text-[#174A8B]" />
              <Input
                id="password"
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className={inputCls}
              />
            </div>

            {/* FORGOT PASSWORD / LOGIN BUTTON */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <Link
                href="#"
                className="whitespace-nowrap text-xs font-medium text-[#174A8B] transition hover:text-[#3986CF]"
              >
                Forgot your password?
              </Link>
              <Button
                type="submit"
                disabled={loading}
                className="h-11 min-w-[100px] rounded-full bg-[#FF922E] px-8 text-sm font-medium text-white shadow-md transition hover:bg-[#E87918]"
              >
                {loading ? "Logging in..." : "Login"}
              </Button>
            </div>

          </form>
        </div>
      </section>

      {/* RIGHT SIDE - ABSTRACT GRADIENT BLOBS */}
      <section className="relative hidden min-h-screen w-1/2 items-center justify-center overflow-hidden bg-[#F4F8FD] lg:flex">
        <div className="absolute -right-32 -top-32 h-[600px] w-[600px] rounded-full bg-gradient-to-br from-[#3986CF] to-[#174A8B] opacity-90 blur-[1px]" />
        <div className="absolute -bottom-40 -left-24 h-[550px] w-[550px] rounded-full bg-gradient-to-tr from-[#DCEBFA] to-[#91C5F0] opacity-90" />
        <div className="absolute right-20 top-24 h-[220px] w-[220px] rounded-full bg-gradient-to-br from-[#FFB366] to-[#FF922E] opacity-90 blur-[1px]" />
        <div className="absolute bottom-24 right-20 h-[160px] w-[160px] rounded-full bg-gradient-to-br from-[#3986CF] to-[#174A8B]" />
        <div className="absolute bottom-48 left-32 h-[110px] w-[110px] rounded-full bg-[#FFF0DE]" />
        <div className="absolute left-1/2 top-1/2 h-[350px] w-[350px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-[#91C5F0] via-[#3986CF] to-[#174A8B] opacity-80 blur-[2px]" />
      </section>
    </main>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { apiClient, errorMessage } from "@/lib/api";
import { CONFIG } from "@/lib/config";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserRound, LockKeyhole, Building2, KeyRound } from "lucide-react";

type Role = "landlord" | "tenant";

const ROLES: { value: Role; label: string; desc: string; icon: typeof Building2 }[] = [
  { value: "tenant", label: "Tenant", desc: "View my room & rent", icon: KeyRound },
  { value: "landlord", label: "Landlord", desc: "Manage rooms & rentals", icon: Building2 },
];

export default function RegisterPage() {
  const router = useRouter();
  const { isChecking } = useAuthGuard({ requireAuth: false });

  const [role, setRole] = useState<Role>("tenant");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  if (isChecking) return null;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await apiClient("/auth/register", {
        method: "POST",
        body: JSON.stringify({ username: username.trim(), password, role }),
      });

      setSuccess(`Registered as ${role === "landlord" ? "Landlord" : "Tenant"}! Redirecting to login…`);
      setTimeout(() => router.push(CONFIG.ROUTES.LOGIN), 1200);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    "h-12 rounded-full border-none bg-white pl-14 text-sm shadow-[0_3px_12px_rgba(57,134,207,0.15)] ring-1 ring-gray-100 placeholder:text-gray-400 focus-visible:ring-2 focus-visible:ring-[#3986CF]";

  return (
    <main className="relative flex min-h-screen w-full overflow-hidden bg-white">
      {/* LEFT SIDE - REGISTER FORM */}
      <section className="relative z-10 flex w-full items-center justify-center px-8 py-12 lg:w-1/2">
        <div className="w-full max-w-[390px]">
          {/* LOGIN / SIGN UP TABS */}
          <div className="mb-10 flex items-center gap-12">
            <Link
              href={CONFIG.ROUTES.LOGIN}
              className="relative pb-3 text-lg font-medium text-gray-300 transition hover:text-[#174A8B]"
            >
              Login
            </Link>
            <div className="relative pb-3 text-lg font-bold text-[#174A8B]">
              Sign up
              <span className="absolute bottom-0 left-0 h-[2px] w-full bg-[#FF922E]" />
            </div>
          </div>

          <form onSubmit={handleRegister} className="space-y-6">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">{error}</div>
            )}
            {success && (
              <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">{success}</div>
            )}

            {/* ROLE PICKER */}
            <div>
              <p className="mb-3 text-sm font-medium text-[#174A8B]">Register as</p>
              <div className="grid grid-cols-2 gap-3">
                {ROLES.map(({ value, label, desc, icon: Icon }) => {
                  const active = role === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRole(value)}
                      aria-pressed={active}
                      className={`flex flex-col items-start rounded-2xl p-4 text-left transition ${
                        active
                          ? "bg-gradient-to-br from-[#3986CF] to-[#174A8B] text-white shadow-md"
                          : "bg-white text-[#174A8B] ring-1 ring-[#DCEBFA] hover:ring-[#3986CF]"
                      }`}
                    >
                      <Icon size={22} className={active ? "text-[#FFB366]" : "text-[#FF922E]"} />
                      <span className="mt-2 text-sm font-bold">{label}</span>
                      <span className={`text-xs ${active ? "text-white/80" : "text-gray-400"}`}>{desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* USERNAME */}
            <div className="relative">
              <UserRound size={19} className="absolute left-5 top-1/2 z-10 -translate-y-1/2 text-[#3986CF]" />
              <Input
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
              <LockKeyhole size={19} className="absolute left-5 top-1/2 z-10 -translate-y-1/2 text-[#3986CF]" />
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className={inputCls}
              />
            </div>

            {/* CONFIRM PASSWORD */}
            <div className="relative">
              <LockKeyhole size={19} className="absolute left-5 top-1/2 z-10 -translate-y-1/2 text-[#3986CF]" />
              <Input
                type="password"
                placeholder="Confirm password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                className={inputCls}
              />
            </div>

            {/* LOGIN LINK / REGISTER BUTTON */}
            <div className="flex items-center justify-between gap-4 pt-2">
              <Link
                href={CONFIG.ROUTES.LOGIN}
                className="text-xs font-medium text-[#174A8B] transition hover:text-[#3986CF]"
              >
                Already have an account?
              </Link>
              <Button
                type="submit"
                disabled={loading}
                className="h-11 min-w-[125px] rounded-full bg-[#FF922E] px-8 text-sm font-medium text-white shadow-md transition hover:bg-[#E87918]"
              >
                {loading ? "Registering..." : "Sign up"}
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

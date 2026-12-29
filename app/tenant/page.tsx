"use client";

import { useCallback, useEffect, useState } from "react";

import { useAuthGuard } from "@/hooks/useAuthGuard";
import { apiClient, errorMessage, toList } from "@/lib/api";
import { getCurrentUser, logout } from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { kwh, pesoAmount as peso, pesoRate, type ElectricityBill } from "@/lib/electricity";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarClock, CalendarDays, DoorOpen, LogOut, RefreshCw, Wallet, Zap } from "lucide-react";

interface Room {
  room_id: number;
  room_code: string;
}

interface Rent {
  rental_id: number;
  room_id: number;
  rate: number;
  id: number; // user id
  due_date?: string | null;
  created_at?: string;
}

const formatDate = (d: Date) => d.toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric" });

const toDate = (value?: string | null): Date | null => {
  const date = value ? new Date(value) : null;
  return date && !isNaN(date.getTime()) ? date : null;
};

const daysUntil = (d: Date) => {
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  return Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
};

const dueText = (days: number) => {
  if (days < 0) return `Overdue by ${-days} day(s)`;
  if (days === 0) return "Due today!";
  return days === 1 ? "Due tomorrow" : `${days} days left`;
};

type MyRental = { rent: Rent | null; room: Room | null; bills: ElectricityBill[]; billsError: string };

/** Loads the logged-in tenant's most recent rental, its room and its electricity bills. */
async function fetchMyRental(): Promise<MyRental> {
  const { id } = getCurrentUser();
  let billsError = "";
  const [rents, rooms, electricity] = await Promise.all([
    apiClient<unknown>(CONFIG.ENDPOINTS.RENTS, { requiresAuth: true }),
    apiClient<unknown>(CONFIG.ENDPOINTS.ROOMS, { requiresAuth: true }),
    apiClient<unknown>(CONFIG.ENDPOINTS.ELECTRICITY, { requiresAuth: true }).catch((e) => {
      // still show the room and rent when only the electricity bills fail
      billsError = `Electricity bills could not be loaded. ${errorMessage(e)}`;
    }),
  ]);
  const rent =
    toList<Rent>(rents)
      .filter((r) => r.id === id)
      .sort((a, b) => b.rental_id - a.rental_id)[0] ?? null;
  const room = rent ? toList<Room>(rooms).find((r) => r.room_id === rent.room_id) ?? null : null;
  // the server sends the newest bill first
  const bills = toList<ElectricityBill>(electricity).filter((b) => b.rental_id === rent?.rental_id);
  return { rent, room, bills, billsError };
}

const cardCls = "rounded-2xl border-none shadow-[0_3px_12px_rgba(57,134,207,0.15)] ring-1 ring-[#DCEBFA]";

export default function TenantPage() {
  const { isChecking } = useAuthGuard({ requireAuth: true, role: "tenant" });

  const [rent, setRent] = useState<Rent | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [bills, setBills] = useState<ElectricityBill[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(
    () =>
      fetchMyRental()
        .then((mine) => {
          setRent(mine.rent);
          setRoom(mine.room);
          setBills(mine.bills);
          setError(mine.billsError);
        })
        .catch((e) => setError(errorMessage(e)))
        .finally(() => setIsLoading(false)),
    []
  );

  useEffect(() => {
    if (!isChecking) load();
  }, [isChecking, load]);

  if (isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-gray-500">Verifying session...</p>
      </div>
    );
  }

  const due = toDate(rent?.due_date);
  const started = toDate(rent?.created_at);
  const latestBill = bills.at(0);
  const total = Number(rent?.rate || 0) + Number(latestBill?.amount || 0);
  const daysLeft = due ? daysUntil(due) : null;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#F4F8FD] text-[#252525]">
      {/* decorative blobs */}
      <div className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-gradient-to-br from-[#3986CF] to-[#174A8B] opacity-90" />
      <div className="pointer-events-none absolute right-40 top-40 h-[120px] w-[120px] rounded-full bg-gradient-to-br from-[#FFB366] to-[#FF922E] opacity-90" />

      <div className="relative mx-auto max-w-5xl px-6 py-10">
        <header className="mb-8 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-gray-500">Welcome back,</p>
            <h1 className="text-3xl font-bold text-[#174A8B]">{getCurrentUser().username}</h1>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="rounded-full bg-white"
              aria-label="Refresh"
              disabled={isLoading}
              onClick={() => {
                setIsLoading(true);
                load();
              }}
            >
              <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
            </Button>
            <Button onClick={logout} className="rounded-full bg-[#FF922E] text-white hover:bg-[#E87918]">
              <LogOut size={16} /> Logout
            </Button>
          </div>
        </header>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">{error}</div>
        )}

        {isLoading ? (
          <p className="text-sm text-gray-500">Loading your rental… (the server may take a minute to wake up)</p>
        ) : rent ? (
          <>
            <div
              className={`mb-6 flex flex-wrap items-center gap-4 rounded-2xl p-5 text-white shadow-md ${
                daysLeft !== null && daysLeft <= 3
                  ? "bg-gradient-to-r from-[#FF922E] to-[#E87918]"
                  : "bg-gradient-to-r from-[#174A8B] to-[#3986CF]"
              }`}
            >
              <CalendarClock size={34} />
              <div>
                <p className="text-sm opacity-90">Next payment due</p>
                <p className="text-2xl font-bold">{due ? formatDate(due) : "Not set yet"}</p>
                {daysLeft !== null && <p className="text-sm opacity-90">{dueText(daysLeft)}</p>}
              </div>
              <div className="ml-auto text-right">
                <p className="text-sm opacity-90">Amount due</p>
                <p className="text-2xl font-bold">{peso(total)}</p>
                {latestBill && <p className="text-sm opacity-90">Rent + electricity</p>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Card className={cardCls}>
                <CardContent className="pt-1">
                  <DoorOpen className="mb-3 text-[#174A8B]" size={22} />
                  <p className="text-sm text-gray-500">My Room</p>
                  <p className="text-2xl font-bold text-[#174A8B]">{room?.room_code ?? `#${rent.room_id}`}</p>
                </CardContent>
              </Card>
              <Card className={cardCls}>
                <CardContent className="pt-1">
                  <Wallet className="mb-3 text-[#174A8B]" size={22} />
                  <p className="text-sm text-gray-500">Monthly Rent</p>
                  <p className="text-2xl font-bold text-[#174A8B]">{peso(rent.rate)}</p>
                </CardContent>
              </Card>
              <Card className={cardCls}>
                <CardContent className="pt-1">
                  <CalendarDays className="mb-3 text-[#3986CF]" size={22} />
                  <p className="text-sm text-gray-500">Rental Started</p>
                  <p className="text-lg font-bold text-[#174A8B]">{started ? formatDate(started) : "—"}</p>
                </CardContent>
              </Card>
            </div>

            <Card className={`${cardCls} mt-6`}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg text-[#174A8B]">
                  <Zap size={20} className="text-[#FF922E]" /> Electricity Bill
                </CardTitle>
              </CardHeader>
              <CardContent>
                {latestBill ? (
                  <>
                    <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
                      {[
                        ["Previous Reading", kwh(latestBill.previous_reading)],
                        ["Current Reading", kwh(latestBill.current_reading)],
                        ["Total Consumption", kwh(latestBill.consumption)],
                        ["Rate per kWh", pesoRate(latestBill.rate)],
                        ["Total", peso(latestBill.amount)],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <p className="text-sm text-gray-500">{label}</p>
                          <p className="mt-1 text-lg font-bold text-[#174A8B]">{value}</p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-4 text-xs text-gray-500">
                      Meter read on {formatDate(new Date(latestBill.reading_date))}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-gray-500">{error ? "Not available right now." : "No electricity bill posted yet."}</p>
                )}

                {bills.length > 1 && (
                  <div className="mt-6 overflow-x-auto">
                    <p className="mb-2 text-sm font-semibold text-[#174A8B]">Past bills</p>
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-y border-[#DCEBFA] bg-[#F4F8FD] text-[#174A8B]">
                          {["Date", "Previous", "Current", "Consumption", "Rate", "Total"].map((h) => (
                            <th key={h} className="px-3 py-2 font-semibold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {bills.slice(1).map((b) => (
                          <tr key={b.bill_id} className="border-b border-[#DCEBFA]">
                            <td className="px-3 py-2">{formatDate(new Date(b.reading_date))}</td>
                            <td className="px-3 py-2">{kwh(b.previous_reading)}</td>
                            <td className="px-3 py-2">{kwh(b.current_reading)}</td>
                            <td className="px-3 py-2">{kwh(b.consumption)}</td>
                            <td className="px-3 py-2">{pesoRate(b.rate)}</td>
                            <td className="px-3 py-2 font-medium">{peso(b.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          !error && (
            <Card className={cardCls}>
              <CardContent className="py-10 text-center">
                <DoorOpen className="mx-auto mb-3 text-[#3986CF]" size={36} />
                <p className="font-semibold text-[#174A8B]">No rental assigned yet</p>
                <p className="mt-1 text-sm text-gray-500">Please contact your landlord to be assigned a room.</p>
              </CardContent>
            </Card>
          )
        )}
      </div>
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { useAuthGuard } from "@/hooks/useAuthGuard";
import { clearTokens, getCurrentUser, logout } from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { isLandlord } from "@/lib/role";
import { kwh, pesoAmount, pesoRate, type ElectricityBill } from "@/lib/electricity";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  LayoutDashboard,
  DoorOpen,
  Receipt,
  Users as UsersIcon,
  LogOut,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  Eye,
  X,
  Zap,
} from "lucide-react";

/* ======================================================
   ENDPOINTS — change these if your backend uses other paths
   ====================================================== */
const ENDPOINTS = {
  users: "/users",
  rooms: "/room",
  rents: "/rent",
  electricity: "/electricity",
};

/* ======================================================
   TYPES (match the MySQL tables)
   ====================================================== */
interface User {
  id: number;
  username: string;
  role: string;
}

interface Room {
  room_id: number;
  room_code: string;
  room_status: "available" | "occupied";
  id: number | null; // user id
  created_at?: string;
}

interface Rent {
  rental_id: number;
  room_id: number;
  rate: number;
  id: number | null; // user id
  due_date?: string | null;
  created_at?: string;
}

type Tab = "overview" | "rooms" | "rents" | "electricity" | "users";
type FormMode = "create" | "update" | "read" | null;

/* ======================================================
   SMALL HELPERS
   ====================================================== */
const peso = (n: number) => "₱" + Number(n || 0).toLocaleString("en-PH");

const toList = <T,>(body: any): T[] => {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object") {
    for (const v of Object.values(body)) if (Array.isArray(v)) return v as T[];
  }
  return [];
};

const toOne = <T,>(body: any): T =>
  body && typeof body === "object" && !Array.isArray(body) && body.data ? body.data : body;

/** Date from the server -> "2026-12-20" for <input type="date"> */
const toInputDate = (d?: string | null) => {
  const x = d ? new Date(d) : null;
  if (!x || isNaN(x.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

const selectCls =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-[#3986CF]";

  /* ======================================================
   UI PIECES
   ====================================================== */
const FormCard = ({
  title,
  subtitle,
  children,
  onClose,
}: {
  onClose: () => void;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) => (
  <Card className="mb-6 rounded-2xl border-none shadow-[0_3px_12px_rgba(57,134,207,0.15)] ring-1 ring-[#DCEBFA]">
    <CardHeader>
      <div className="flex items-start justify-between">
        <div>
          <CardTitle className="text-lg text-[#174A8B]">{title}</CardTitle>
          <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X size={16} />
        </Button>
      </div>
    </CardHeader>
    <CardContent>{children}</CardContent>
  </Card>
);

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-2">
    <label className="text-sm font-medium text-[#174A8B]">{label}</label>
    {children}
  </div>
);

const FormActions = ({ submitLabel, onCancel }: { submitLabel: string; onCancel: () => void }) => (
  <div className="mt-5 flex justify-end gap-2">
    <Button type="button" variant="outline" className="rounded-full" onClick={onCancel}>
      Cancel
    </Button>
    <Button type="submit" className="rounded-full bg-[#FF922E] px-6 text-white hover:bg-[#E87918]">
      {submitLabel}
    </Button>
  </div>
);

const Detail = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div>
    <p className="text-sm text-gray-500">{label}</p>
    <p className="mt-1 font-medium">{value}</p>
  </div>
);

const RowActions = ({
  onRead,
  onUpdate,
  onDelete,
}: {
  onRead: () => void;
  onUpdate: () => void;
  onDelete: () => void;
}) => (
  <div className="flex justify-end gap-2">
    <Button size="sm" variant="outline" onClick={onRead}>
      <Eye size={14} /> Read
    </Button>
    <Button size="sm" variant="outline" onClick={onUpdate}>
      <Pencil size={14} /> Update
    </Button>
    <Button size="sm" className="bg-red-50 text-red-600 hover:bg-red-100" onClick={onDelete}>
      <Trash2 size={14} /> Delete
    </Button>
  </div>
);

const StatusBadge = ({ status }: { status: string }) => (
  <span
    className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
      status === "available" ? "bg-[#DCEBFA] text-[#174A8B]" : "bg-[#FFF0DE] text-[#E87918]"
    }`}
  >
    {status}
  </span>
);

const TableCard = ({
  title,
  subtitle,
  createLabel,
  head,
  children,
  empty,
  isLoading,
  onRefresh,
  onCreate,
}: {
  isLoading: boolean;
  onRefresh: () => void;
  onCreate: () => void;
  title: string;
  subtitle: string;
  createLabel: string;
  head: string[];
  children: React.ReactNode;
  empty: boolean;
}) => (
  <Card className="rounded-2xl border-none shadow-[0_3px_12px_rgba(57,134,207,0.15)] ring-1 ring-[#DCEBFA]">
    <CardHeader>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <CardTitle className="text-lg text-[#174A8B]">{title}</CardTitle>
          <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-full" onClick={onRefresh} disabled={isLoading}>
            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
            {isLoading ? "Loading..." : "Refresh"}
          </Button>
          <Button onClick={onCreate} className="rounded-full bg-[#FF922E] text-white hover:bg-[#E87918]">
            <Plus size={14} /> {createLabel}
          </Button>
        </div>
      </div>
    </CardHeader>
    <CardContent>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-[#DCEBFA] bg-[#F4F8FD] text-[#174A8B]">
              {head.map((h, i) => (
                <th
                  key={h}
                  className={`px-3 py-3 font-semibold ${i === head.length - 1 ? "text-right" : "text-left"}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {empty ? (
              <tr>
                <td colSpan={head.length} className="py-8 text-center text-gray-500">
                  {isLoading ? "Loading..." : "No records found."}
                </td>
              </tr>
            ) : (
              children
            )}
          </tbody>
        </table>
      </div>
    </CardContent>
  </Card>
);


export default function Dashboard() {
  const router = useRouter();
  const { isChecking } = useAuthGuard({ requireAuth: true, role: "landlord" });

  const [tab, setTab] = useState<Tab>("overview");
  const [isLoading, setIsLoading] = useState(false);

  const [users, setUsers] = useState<User[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [rents, setRents] = useState<Rent[]>([]);
  const [bills, setBills] = useState<ElectricityBill[]>([]);

  // shared form state
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [selected, setSelected] = useState<any>(null);

  // user form
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("");

  // room form
  const [roomCode, setRoomCode] = useState("");
  const [roomStatus, setRoomStatus] = useState<"available" | "occupied">("available");
  const [roomUserId, setRoomUserId] = useState("");

  // rent form
  const [rentRoomId, setRentRoomId] = useState("");
  const [rentRate, setRentRate] = useState("");
  const [rentUserId, setRentUserId] = useState("");
  const [rentDueDate, setRentDueDate] = useState("");

  // electricity form
  const [billRentalId, setBillRentalId] = useState("");
  const [prevReading, setPrevReading] = useState("");
  const [currReading, setCurrReading] = useState("");
  const [kwhRate, setKwhRate] = useState("");
  const [readingDate, setReadingDate] = useState("");

  const [loadError, setLoadError] = useState("");

  /* ---------------- API ---------------- */
  const getAuthHeaders = () => {
    const accessToken = localStorage.getItem(CONFIG.STORAGE_KEYS.ACCESS_TOKEN);
    return {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    };
  };

  const request = async (path: string, method = "GET", body?: unknown) => {
    const response = await fetch(`${CONFIG.API_BASE_URL}${path}`, {
      method,
      headers: getAuthHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    });

    const text = await response.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }

    if (!response.ok) {
      console.error(`${method} ${path} failed:`, { status: response.status, response: data });
      if (response.status === 401) {
        clearTokens();
        router.push(CONFIG.ROUTES.LOGIN);
      }
      throw new Error(data?.message || data?.error || `Request failed (${response.status})`);
    }
    return data;
  };

  const fetchAll = async () => {
    setIsLoading(true);
    const [u, r, re, el] = await Promise.allSettled([
      request(ENDPOINTS.users),
      request(ENDPOINTS.rooms),
      request(ENDPOINTS.rents),
      request(ENDPOINTS.electricity),
    ]);
    if (u.status === "fulfilled") setUsers(toList<User>(u.value));
    if (r.status === "fulfilled") setRooms(toList<Room>(r.value));
    if (re.status === "fulfilled") setRents(toList<Rent>(re.value));
    if (el.status === "fulfilled") setBills(toList<ElectricityBill>(el.value));
    const failed = [u, r, re, el].find((x) => x.status === "rejected");
    setLoadError(failed ? String(failed.reason?.message ?? "Please try again.") : "");
    setIsLoading(false);
  };

  useEffect(() => {
    if (!isChecking) fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isChecking]);

  /* ---------------- FORM CONTROL ---------------- */
  const handleClose = () => {
    setFormMode(null);
    setSelected(null);
    setUsername("");
    setPassword("");
    setRole("");
    setRoomCode("");
    setRoomStatus("available");
    setRoomUserId("");
    setRentRoomId("");
    setRentRate("");
    setRentUserId("");
    setRentDueDate("");
    setBillRentalId("");
    setPrevReading("");
    setCurrReading("");
    setKwhRate("");
    setReadingDate(toInputDate(new Date().toISOString()));
  };

  const switchTab = (t: Tab) => {
    handleClose();
    setTab(t);
  };

  const openCreate = () => {
    handleClose();
    setRole("tenant"); // new users are tenants unless changed
    setFormMode("create");
  };

  const handleRead = async (path: string, id: number) => {
    try {
      const data = toOne(await request(`${path}/${id}`));
      setSelected(data);
      setFormMode("read");
    } catch (e: any) {
      alert(`Unable to retrieve details. ${e.message}`);
    }
  };

  const handleDelete = async (path: string, id: number, label: string) => {
    if (!window.confirm(`Are you sure you want to delete ${label}? This cannot be undone.`)) return;
    try {
      await request(`${path}/${id}`, "DELETE");
      alert(`${label} deleted successfully!`);
      handleClose();
      await fetchAll();
    } catch (e: any) {
      alert(`Unable to delete ${label}. ${e.message}`);
    }
  };

  /* ---------------- USERS ---------------- */
  const openUpdateUser = (u: User) => {
    handleClose();
    setSelected(u);
    setUsername(u.username);
    setRole(u.role);
    setFormMode("update");
  };

  const submitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !role.trim() || (formMode === "create" && !password.trim())) {
      return alert("Please complete all fields.");
    }
    const body: any = { username: username.trim(), role: role.trim() };
    if (password.trim()) body.password = password;
    try {
      // POST /users always creates a tenant; the register endpoint saves the chosen role
      if (formMode === "create") await request(CONFIG.ENDPOINTS.REGISTER, "POST", body);
      else await request(`${ENDPOINTS.users}/${selected.id}`, "PUT", body);
      alert(`User ${formMode === "create" ? "created" : "updated"} successfully!`);
      handleClose();
      await fetchAll();
    } catch (e: any) {
      alert(`Unable to save user. ${e.message}`);
    }
  };

  /* ---------------- ROOMS ---------------- */
  const openUpdateRoom = (r: Room) => {
    handleClose();
    setSelected(r);
    setRoomCode(r.room_code);
    setRoomStatus(r.room_status);
    setRoomUserId(hasTenant(r) ? String(r.id) : "");
    setFormMode("update");
  };

  /** A room with a tenant is occupied, a room without one is available */
  const pickRoomTenant = (userId: string) => {
    setRoomUserId(userId);
    setRoomStatus(userId ? "occupied" : "available");
  };

  const submitRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) return alert("Please enter a room code.");
    if (roomStatus === "occupied" && !roomUserId) return alert("Please choose a tenant for an occupied room, or set it to Available.");
    const body = {
      room_code: roomCode.trim(),
      room_status: roomStatus,
      // room.id is required in the database, so a room without a tenant is saved under the logged-in account
      id: roomUserId ? Number(roomUserId) : getCurrentUser().id,
    };
    try {
      if (formMode === "create") await request(ENDPOINTS.rooms, "POST", body);
      else await request(`${ENDPOINTS.rooms}/${selected.room_id}`, "PUT", body);
      alert(`Room ${formMode === "create" ? "created" : "updated"} successfully!`);
      handleClose();
      await fetchAll();
    } catch (e: any) {
      alert(`Unable to save room. ${e.message}`);
    }
  };

  /* ---------------- RENTS ---------------- */
  const openUpdateRent = (r: Rent) => {
    handleClose();
    setSelected(r);
    setRentRoomId(String(r.room_id));
    setRentRate(String(r.rate));
    setRentUserId(r.id ? String(r.id) : "");
    setRentDueDate(toInputDate(r.due_date));
    setFormMode("update");
  };

  const submitRent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rentRoomId || !rentUserId || !rentRate) return alert("Please choose a room, a tenant and enter a rate.");
    const body = {
      room_id: Number(rentRoomId),
      rate: Number(rentRate),
      id: Number(rentUserId),
      due_date: rentDueDate || null,
    };
    try {
      if (formMode === "create") {
        await request(ENDPOINTS.rents, "POST", body);
        // mark the room as occupied by this tenant
        const room = rooms.find((r) => r.room_id === body.room_id);
        if (room && (room.room_status !== "occupied" || room.id !== body.id)) {
          await request(`${ENDPOINTS.rooms}/${room.room_id}`, "PUT", {
            room_code: room.room_code,
            room_status: "occupied",
            id: body.id,
          }).catch(() => {});
        }
      } else {
        await request(`${ENDPOINTS.rents}/${selected.rental_id}`, "PUT", body);
      }
      alert(`Rental ${formMode === "create" ? "created" : "updated"} successfully!`);
      handleClose();
      await fetchAll();
    } catch (e: any) {
      alert(`Unable to save rental. ${e.message}`);
    }
  };

  /* ---------------- ELECTRICITY ---------------- */
  /** Choosing a rental continues from its last reading and rate */
  const pickBillRental = (rentalId: string) => {
    setBillRentalId(rentalId);
    if (formMode !== "create") return;
    // bills are sorted newest first
    const last = bills.find((b) => String(b.rental_id) === rentalId);
    setPrevReading(last ? String(Number(last.current_reading)) : "");
    setKwhRate(last ? String(Number(last.rate)) : "");
  };

  const openUpdateBill = (b: ElectricityBill) => {
    handleClose();
    setSelected(b);
    setBillRentalId(String(b.rental_id));
    setPrevReading(String(Number(b.previous_reading)));
    setCurrReading(String(Number(b.current_reading)));
    setKwhRate(String(Number(b.rate)));
    setReadingDate(b.reading_date);
    setFormMode("update");
  };

  const consumption = Number(currReading) - Number(prevReading);

  const submitBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billRentalId || prevReading === "" || currReading === "" || kwhRate === "" || !readingDate) {
      return alert("Please complete all fields.");
    }
    if (consumption < 0) return alert("The current reading cannot be lower than the previous reading.");
    const body = {
      rental_id: Number(billRentalId),
      previous_reading: Number(prevReading),
      current_reading: Number(currReading),
      rate: Number(kwhRate),
      reading_date: readingDate,
    };
    try {
      if (formMode === "create") await request(ENDPOINTS.electricity, "POST", body);
      else await request(`${ENDPOINTS.electricity}/${selected.bill_id}`, "PUT", body);
      alert(`Electricity bill ${formMode === "create" ? "created" : "updated"} successfully!`);
      handleClose();
      await fetchAll();
    } catch (e: any) {
      alert(`Unable to save electricity bill. ${e.message}`);
    }
  };

  /* ---------------- LOOKUPS ---------------- */
  const roomCodeOf = (id: number) => rooms.find((r) => r.room_id === id)?.room_code ?? `#${id}`;
  const userNameOf = (id: number | null) =>
    id == null ? "—" : users.find((u) => u.id === id)?.username ?? `User #${id}`;

  /**
   * room.id is required in the database, so an empty room is saved under a landlord or the
   * logged-in account. Only an available room can be empty: an occupied one always has a tenant.
   */
  const hasTenant = (r: Pick<Room, "id" | "room_status">) =>
    r.id != null &&
    (r.room_status === "occupied" ||
      (r.id !== getCurrentUser().id && !isLandlord(users.find((u) => u.id === r.id)?.role ?? "")));
  const roomTenantOf = (r: Pick<Room, "id" | "room_status">) => (hasTenant(r) ? userNameOf(r.id) : "—");

  /** Rooms that can get a new rental: available ones, and ones with a tenant but no rental yet */
  const rentableRooms = rooms.filter(
    (r) => r.room_status === "available" || (hasTenant(r) && !rents.some((x) => x.room_id === r.room_id))
  );

  /** Choosing a room fills in its tenant; a room without one leaves the tenant to be picked */
  const pickRentRoom = (roomId: string) => {
    setRentRoomId(roomId);
    const room = rooms.find((r) => String(r.room_id) === roomId);
    if (room && hasTenant(room)) setRentUserId(String(room.id));
    else if (formMode === "create") setRentUserId("");
  };

  const available = rooms.filter((r) => r.room_status === "available").length;
  const occupied = rooms.filter((r) => r.room_status === "occupied").length;
  const totalRent = rents.reduce((s, r) => s + Number(r.rate || 0), 0);


  if (isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-gray-500">Verifying session...</p>
      </div>
    );
  }

  const NAV: { key: Tab; label: string; icon: any }[] = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "rooms", label: "Rooms", icon: DoorOpen },
    { key: "rents", label: "Rentals", icon: Receipt },
    { key: "electricity", label: "Electricity", icon: Zap },
    { key: "users", label: "Users", icon: UsersIcon },
  ];

  const titles: Record<Tab, [string, string]> = {
    overview: ["Dashboard", "Rental Management System overview"],
    rooms: ["Rooms", "Manage rooms and their availability"],
    rents: ["Rentals", "Manage rental records and rates"],
    electricity: ["Electricity", "Record meter readings and electricity bills"],
    users: ["Users", "Manage system users"],
  };

  const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : "—");

  /* ======================================================
     RENDER
     ====================================================== */
  return (
    <main className="flex min-h-screen bg-[#F4F8FD] text-[#252525]">
      {/* SIDEBAR */}
      <aside className="relative hidden w-64 flex-col overflow-hidden bg-gradient-to-b from-[#174A8B] to-[#3986CF] text-white md:flex">
        <div className="absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-[#91C5F0] opacity-30" />
        <div className="absolute -right-10 top-40 h-24 w-24 rounded-full bg-[#FF922E] opacity-70" />

        <div className="relative px-6 py-7">
          <p className="text-xl font-bold">Rental Dashboard</p>
        </div>

        <nav className="relative flex-1 space-y-1 px-3">
          {NAV.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => switchTab(key)}
              className={`flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-sm transition ${
                tab === key ? "bg-white font-semibold text-[#174A8B] shadow" : "text-white/90 hover:bg-white/15"
              }`}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>

        <div className="relative p-4">
          <Button
            onClick={logout}
            className="w-full rounded-full bg-[#FF922E] text-white hover:bg-[#E87918]"
          >
            <LogOut size={16} /> Logout
          </Button>
        </div>
      </aside>

      {/* CONTENT */}
      <div className="flex-1">
        <div className="mx-auto max-w-6xl px-6 py-8 md:px-10">
          {/* HEADER */}
          <header className="mb-6 flex items-center justify-between border-b border-[#DCEBFA] pb-5">
            <div>
              <h1 className="text-3xl font-bold text-[#174A8B]">{titles[tab][0]}</h1>
              <p className="mt-1 text-sm text-gray-500">{titles[tab][1]}</p>
            </div>
            <Button
              onClick={logout}
              className="rounded-full bg-red-50 text-red-600 hover:bg-red-100 md:hidden"
            >
              <LogOut size={16} />
            </Button>
          </header>

          {/* MOBILE TABS */}
          <div className="mb-6 flex gap-2 overflow-x-auto md:hidden">
            {NAV.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => switchTab(key)}
                className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm ${
                  tab === key ? "bg-[#174A8B] text-white" : "bg-white text-[#174A8B]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loadError && (
            <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              Some data could not be loaded. {loadError}
            </div>
          )}

          {/* ================= OVERVIEW ================= */}
          {tab === "overview" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Total Rooms", value: rooms.length, bar: "bg-[#174A8B]" },
                  { label: "Available", value: available, bar: "bg-[#3986CF]" },
                  { label: "Occupied", value: occupied, bar: "bg-[#FF922E]" },
                  { label: "Monthly Rent Total", value: peso(totalRent), bar: "bg-[#91C5F0]" },
                ].map((s) => (
                  <Card
                    key={s.label}
                    className="rounded-2xl border-none shadow-[0_3px_12px_rgba(57,134,207,0.15)] ring-1 ring-[#DCEBFA]"
                  >
                    <CardContent className="pt-1">
                      <div className={`mb-3 h-1.5 w-10 rounded-full ${s.bar}`} />
                      <p className="text-sm text-gray-500">{s.label}</p>
                      <p className="text-2xl font-bold text-[#174A8B]">{s.value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <Card className="rounded-2xl border-none shadow-[0_3px_12px_rgba(57,134,207,0.15)] ring-1 ring-[#DCEBFA]">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-lg text-[#174A8B]">Rooms</CardTitle>
                    <button onClick={() => switchTab("rooms")} className="text-sm font-medium text-[#FF922E]">
                      Manage →
                    </button>
                  </CardHeader>
                  <CardContent>
                    {rooms.length === 0 ? (
                      <p className="text-sm text-gray-500">{isLoading ? "Loading..." : "No rooms yet."}</p>
                    ) : (
                      <ul className="divide-y divide-[#DCEBFA] text-sm">
                        {rooms.slice(0, 6).map((r) => (
                          <li key={r.room_id} className="flex items-center justify-between py-2.5">
                            <span className="font-medium">{r.room_code}</span>
                            <StatusBadge status={r.room_status} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>

                <Card className="rounded-2xl border-none shadow-[0_3px_12px_rgba(57,134,207,0.15)] ring-1 ring-[#DCEBFA]">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-lg text-[#174A8B]">Recent Rentals</CardTitle>
                    <button onClick={() => switchTab("rents")} className="text-sm font-medium text-[#FF922E]">
                      Manage →
                    </button>
                  </CardHeader>
                  <CardContent>
                    {rents.length === 0 ? (
                      <p className="text-sm text-gray-500">{isLoading ? "Loading..." : "No rentals yet."}</p>
                    ) : (
                      <ul className="divide-y divide-[#DCEBFA] text-sm">
                        {rents.slice(0, 6).map((r) => (
                          <li key={r.rental_id} className="flex items-center justify-between py-2.5">
                            <span>
                              <span className="font-medium">{roomCodeOf(r.room_id)}</span>
                              <span className="text-gray-400"> · {userNameOf(r.id)}</span>
                            </span>
                            <span className="font-semibold text-[#174A8B]">{peso(r.rate)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {/* ================= ROOMS ================= */}
          {tab === "rooms" && (
            <>
              {(formMode === "create" || formMode === "update") && (
                <FormCard
                  onClose={handleClose}
                  title={formMode === "create" ? "Create New Room" : `Update Room #${selected?.room_id}`}
                  subtitle="Fill in the room details."
                >
                  <form onSubmit={submitRoom}>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Field label="Room Code">
                        <Input placeholder="e.g. RM102" value={roomCode} onChange={(e) => setRoomCode(e.target.value)} />
                      </Field>
                      <Field label="Status">
                        <select
                          className={selectCls}
                          value={roomStatus}
                          onChange={(e) => setRoomStatus(e.target.value as "available" | "occupied")}
                        >
                          <option value="available">Available</option>
                          <option value="occupied">Occupied</option>
                        </select>
                      </Field>
                      <Field label="Tenant (User)">
                        <select className={selectCls} value={roomUserId} onChange={(e) => pickRoomTenant(e.target.value)}>
                          <option value="">— None —</option>
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.username}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    <FormActions onCancel={handleClose} submitLabel={formMode === "create" ? "Create Room" : "Save Changes"} />
                  </form>
                </FormCard>
              )}

              {formMode === "read" && selected && (
                <FormCard onClose={handleClose} title={`Room Details (#${selected.room_id})`} subtitle="Room information retrieved from the backend.">
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-4">
                    <Detail label="Room ID" value={selected.room_id} />
                    <Detail label="Room Code" value={selected.room_code} />
                    <Detail label="Status" value={<StatusBadge status={selected.room_status} />} />
                    <Detail label="Tenant" value={roomTenantOf(selected)} />
                  </div>
                </FormCard>
              )}

              <TableCard
                isLoading={isLoading}
                onRefresh={fetchAll}
                onCreate={openCreate}
                title="Rooms"
                subtitle="All rooms stored in the backend."
                createLabel="Create Room"
                head={["ID", "Room Code", "Status", "Tenant", "Created", "Actions"]}
                empty={rooms.length === 0}
              >
                {rooms.map((r) => (
                  <tr key={r.room_id} className="border-b border-[#DCEBFA] hover:bg-[#F4F8FD]">
                    <td className="px-3 py-3">{r.room_id}</td>
                    <td className="px-3 py-3 font-medium">{r.room_code}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={r.room_status} />
                    </td>
                    <td className="px-3 py-3">{roomTenantOf(r)}</td>
                    <td className="px-3 py-3 text-gray-500">{fmtDate(r.created_at)}</td>
                    <td className="px-3 py-3">
                      <RowActions
                        onRead={() => handleRead(ENDPOINTS.rooms, r.room_id)}
                        onUpdate={() => openUpdateRoom(r)}
                        onDelete={() => handleDelete(ENDPOINTS.rooms, r.room_id, `Room ${r.room_code}`)}
                      />
                    </td>
                  </tr>
                ))}
              </TableCard>
            </>
          )}

          {/* ================= RENTALS ================= */}
          {tab === "rents" && (
            <>
              {(formMode === "create" || formMode === "update") && (
                <FormCard
                  onClose={handleClose}
                  title={formMode === "create" ? "Create New Rental" : `Update Rental #${selected?.rental_id}`}
                  subtitle="Assign a room, tenant and monthly rate."
                >
                  <form onSubmit={submitRent}>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <Field label="Room">
                        <select className={selectCls} value={rentRoomId} onChange={(e) => pickRentRoom(e.target.value)}>
                          <option value="">Select a room…</option>
                          {(formMode === "create" ? rentableRooms : rooms).map(
                            (r) => (
                              <option key={r.room_id} value={r.room_id}>
                                {r.room_code} ({hasTenant(r) ? userNameOf(r.id) : r.room_status})
                              </option>
                            )
                          )}
                        </select>
                      </Field>
                      <Field label="Tenant (User)">
                        <select className={selectCls} value={rentUserId} onChange={(e) => setRentUserId(e.target.value)}>
                          <option value="">Select a tenant…</option>
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.username}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Monthly Rate (₱)">
                        <Input
                          type="number"
                          min={0}
                          placeholder="e.g. 5000"
                          value={rentRate}
                          onChange={(e) => setRentRate(e.target.value)}
                        />
                      </Field>
                      <Field label="Due Date">
                        <Input type="date" value={rentDueDate} onChange={(e) => setRentDueDate(e.target.value)} />
                      </Field>
                    </div>
                    {formMode === "create" && rentableRooms.length === 0 && (
                      <p className="mt-2 text-xs text-[#E87918]">No available rooms. Create a room first.</p>
                    )}
                    <FormActions onCancel={handleClose} submitLabel={formMode === "create" ? "Create Rental" : "Save Changes"} />
                  </form>
                </FormCard>
              )}

              {formMode === "read" && selected && (
                <FormCard
                  onClose={handleClose}
                  title={`Rental Details (#${selected.rental_id})`}
                  subtitle="Rental information retrieved from the backend."
                >
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-4">
                    <Detail label="Rental ID" value={selected.rental_id} />
                    <Detail label="Room" value={roomCodeOf(selected.room_id)} />
                    <Detail label="Tenant" value={userNameOf(selected.id)} />
                    <Detail label="Rate" value={peso(selected.rate)} />
                    <Detail label="Due Date" value={fmtDate(selected.due_date)} />
                  </div>
                </FormCard>
              )}

              <TableCard
                isLoading={isLoading}
                onRefresh={fetchAll}
                onCreate={openCreate}
                title="Rentals"
                subtitle={`${rents.length} rental(s) · Total ${peso(totalRent)} per month`}
                createLabel="Create Rental"
                head={["ID", "Room", "Tenant", "Rate", "Due Date", "Created", "Actions"]}
                empty={rents.length === 0}
              >
                {rents.map((r) => (
                  <tr key={r.rental_id} className="border-b border-[#DCEBFA] hover:bg-[#F4F8FD]">
                    <td className="px-3 py-3">{r.rental_id}</td>
                    <td className="px-3 py-3 font-medium">{roomCodeOf(r.room_id)}</td>
                    <td className="px-3 py-3">{userNameOf(r.id)}</td>
                    <td className="px-3 py-3 font-semibold text-[#174A8B]">{peso(r.rate)}</td>
                    <td className="px-3 py-3 text-gray-500">{fmtDate(r.due_date)}</td>
                    <td className="px-3 py-3 text-gray-500">{fmtDate(r.created_at)}</td>
                    <td className="px-3 py-3">
                      <RowActions
                        onRead={() => handleRead(ENDPOINTS.rents, r.rental_id)}
                        onUpdate={() => openUpdateRent(r)}
                        onDelete={() => handleDelete(ENDPOINTS.rents, r.rental_id, `Rental #${r.rental_id}`)}
                      />
                    </td>
                  </tr>
                ))}
              </TableCard>
            </>
          )}

          {/* ================= ELECTRICITY ================= */}
          {tab === "electricity" && (
            <>
              {(formMode === "create" || formMode === "update") && (
                <FormCard
                  onClose={handleClose}
                  title={formMode === "create" ? "Create Electricity Bill" : `Update Electricity Bill #${selected?.bill_id}`}
                  subtitle="Enter the meter readings. Consumption and total are computed for you."
                >
                  <form onSubmit={submitBill}>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <Field label="Rental">
                        <select className={selectCls} value={billRentalId} onChange={(e) => pickBillRental(e.target.value)}>
                          <option value="">Select a rental…</option>
                          {rents.map((r) => (
                            <option key={r.rental_id} value={r.rental_id}>
                              {roomCodeOf(r.room_id)} ({userNameOf(r.id)})
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Previous Reading (kWh)">
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="e.g. 1200"
                          value={prevReading}
                          onChange={(e) => setPrevReading(e.target.value)}
                        />
                      </Field>
                      <Field label="Current Reading (kWh)">
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="e.g. 1285"
                          value={currReading}
                          onChange={(e) => setCurrReading(e.target.value)}
                        />
                      </Field>
                      <Field label="Rate per kWh (₱)">
                        <Input
                          type="number"
                          min={0}
                          step="0.0001"
                          placeholder="e.g. 12.50"
                          value={kwhRate}
                          onChange={(e) => setKwhRate(e.target.value)}
                        />
                      </Field>
                      <Field label="Reading Date">
                        <Input type="date" value={readingDate} onChange={(e) => setReadingDate(e.target.value)} />
                      </Field>
                    </div>
                    {prevReading !== "" && currReading !== "" && (
                      <p className={`mt-4 text-sm font-medium ${consumption < 0 ? "text-red-600" : "text-[#174A8B]"}`}>
                        {consumption < 0
                          ? "The current reading cannot be lower than the previous reading."
                          : `Total consumption: ${kwh(consumption)} · Total: ${pesoAmount(consumption * Number(kwhRate))}`}
                      </p>
                    )}
                    {rents.length === 0 && (
                      <p className="mt-2 text-xs text-[#E87918]">No rentals yet. Create a rental first.</p>
                    )}
                    <FormActions onCancel={handleClose} submitLabel={formMode === "create" ? "Create Bill" : "Save Changes"} />
                  </form>
                </FormCard>
              )}

              {formMode === "read" && selected && (
                <FormCard
                  onClose={handleClose}
                  title={`Electricity Bill Details (#${selected.bill_id})`}
                  subtitle="Electricity information retrieved from the backend."
                >
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-4">
                    <Detail label="Room" value={roomCodeOf(selected.room_id)} />
                    <Detail label="Tenant" value={userNameOf(selected.id)} />
                    <Detail label="Reading Date" value={fmtDate(selected.reading_date)} />
                    <Detail label="Rate per kWh" value={pesoRate(selected.rate)} />
                    <Detail label="Previous Reading" value={kwh(selected.previous_reading)} />
                    <Detail label="Current Reading" value={kwh(selected.current_reading)} />
                    <Detail label="Total Consumption" value={kwh(selected.consumption)} />
                    <Detail label="Total Amount" value={pesoAmount(selected.amount)} />
                  </div>
                </FormCard>
              )}

              <TableCard
                isLoading={isLoading}
                onRefresh={fetchAll}
                onCreate={openCreate}
                title="Electricity Bills"
                subtitle="Meter readings per rental, newest first."
                createLabel="Create Bill"
                head={["Room", "Tenant", "Reading Date", "Previous", "Current", "Consumption", "Rate", "Total", "Actions"]}
                empty={bills.length === 0}
              >
                {bills.map((b) => (
                  <tr key={b.bill_id} className="border-b border-[#DCEBFA] hover:bg-[#F4F8FD]">
                    <td className="px-3 py-3 font-medium">{roomCodeOf(b.room_id)}</td>
                    <td className="px-3 py-3">{userNameOf(b.id)}</td>
                    <td className="px-3 py-3 text-gray-500">{fmtDate(b.reading_date)}</td>
                    <td className="px-3 py-3">{kwh(b.previous_reading)}</td>
                    <td className="px-3 py-3">{kwh(b.current_reading)}</td>
                    <td className="px-3 py-3 font-medium">{kwh(b.consumption)}</td>
                    <td className="px-3 py-3">{pesoRate(b.rate)}</td>
                    <td className="px-3 py-3 font-semibold text-[#174A8B]">{pesoAmount(b.amount)}</td>
                    <td className="px-3 py-3">
                      <RowActions
                        onRead={() => handleRead(ENDPOINTS.electricity, b.bill_id)}
                        onUpdate={() => openUpdateBill(b)}
                        onDelete={() => handleDelete(ENDPOINTS.electricity, b.bill_id, `Electricity bill #${b.bill_id}`)}
                      />
                    </td>
                  </tr>
                ))}
              </TableCard>
            </>
          )}

          {/* ================= USERS ================= */}
          {tab === "users" && (
            <>
              {(formMode === "create" || formMode === "update") && (
                <FormCard
                  onClose={handleClose}
                  title={formMode === "create" ? "Create New User" : `Update User #${selected?.id}`}
                  subtitle="Fill in the user details."
                >
                  <form onSubmit={submitUser}>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Field label="Username">
                        <Input placeholder="Enter username" value={username} onChange={(e) => setUsername(e.target.value)} />
                      </Field>
                      <Field label={formMode === "create" ? "Password" : "New Password"}>
                        <Input
                          type="password"
                          placeholder={formMode === "create" ? "Enter password" : "Leave blank to keep current"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                      </Field>
                      <Field label="Role">
                        <select className={selectCls} value={role} onChange={(e) => setRole(e.target.value)}>
                          <option value="">Select role…</option>
                          <option value="landlord">Landlord</option>
                          <option value="tenant">Tenant</option>
                        </select>
                      </Field>
                    </div>
                    <FormActions onCancel={handleClose} submitLabel={formMode === "create" ? "Create User" : "Save Changes"} />
                  </form>
                </FormCard>
              )}

              {formMode === "read" && selected && (
                <FormCard onClose={handleClose} title={`User Details (#${selected.id})`} subtitle="User information retrieved from the backend.">
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                    <Detail label="User ID" value={selected.id} />
                    <Detail label="Username" value={selected.username} />
                    <Detail label="Role" value={<span className="capitalize">{selected.role}</span>} />
                  </div>
                </FormCard>
              )}

              <TableCard
                isLoading={isLoading}
                onRefresh={fetchAll}
                onCreate={openCreate}
                title="Users"
                subtitle="All users stored in the backend."
                createLabel="Create User"
                head={["ID", "Username", "Role", "Actions"]}
                empty={users.length === 0}
              >
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-[#DCEBFA] hover:bg-[#F4F8FD]">
                    <td className="px-3 py-3">{u.id}</td>
                    <td className="px-3 py-3 font-medium">{u.username}</td>
                    <td className="px-3 py-3 capitalize">{u.role}</td>
                    <td className="px-3 py-3">
                      <RowActions
                        onRead={() => handleRead(ENDPOINTS.users, u.id)}
                        onUpdate={() => openUpdateUser(u)}
                        onDelete={() => handleDelete(ENDPOINTS.users, u.id, `User #${u.id}`)}
                      />
                    </td>
                  </tr>
                ))}
              </TableCard>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

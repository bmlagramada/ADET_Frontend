/** One electricity reading. MySQL decimals arrive as strings, so wrap them in Number(). */
export interface ElectricityBill {
  bill_id: number;
  rental_id: number;
  room_id: number;
  id: number; // tenant's user id
  previous_reading: number | string;
  current_reading: number | string;
  rate: number | string; // pesos per kWh
  reading_date: string; // YYYY-MM-DD
  consumption: number | string;
  amount: number | string;
}

export const kwh = (n: number | string) =>
  Number(n || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 }) + " kWh";

/** Up to 4 decimals, because the price per kWh often has them (e.g. ₱12.6454). */
export const pesoRate = (n: number | string) =>
  "₱" + Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const pesoAmount = (n: number | string) =>
  "₱" + Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

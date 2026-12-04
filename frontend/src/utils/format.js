export function formatMoney(amount, currency = "USD") {
  if (amount === null || amount === undefined || amount === "") return "—";
  const n = Number(amount);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "RWF" ? 0 : n % 1 === 0 ? 0 : 2,
  }).format(n);
}

export function formatDate(value, opts = { day: "numeric", month: "short", year: "numeric" }) {
  if (!value) return "—";
  const date = typeof value === "string" && value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return date.toLocaleDateString("en-GB", opts);
}

export function toISODate(date) {
  const d = new Date(date);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

export function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function nightsBetween(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const ms = new Date(`${checkOut}T00:00:00`) - new Date(`${checkIn}T00:00:00`);
  return Math.max(Math.round(ms / 86400000), 0);
}

export const todayISO = () => toISODate(new Date());

export const PROPERTY_TYPES = [
  { value: "hotel", label: "Hotel", path: "hotels" },
  { value: "lodge", label: "Lodge", path: "lodges" },
  { value: "apartment", label: "Apartment", path: "apartments" },
  { value: "resort", label: "Resort", path: "resorts" },
  { value: "guesthouse", label: "Guesthouse", path: "guesthouses" },
  { value: "holiday_home", label: "Holiday home", path: "holiday-homes" },
];

export const typeLabel = (v) => PROPERTY_TYPES.find((t) => t.value === v)?.label || v;
export const typePath = (v) => PROPERTY_TYPES.find((t) => t.value === v)?.path || "stays";

export function propertyUrl(p) {
  return `/${typePath(p.property_type)}/${p.slug}`;
}

export const STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  confirmed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  rejected: "bg-red-50 text-red-800 border-red-200",
  cancelled: "bg-zinc-100 text-zinc-700 border-zinc-200",
  completed: "bg-sky-50 text-sky-800 border-sky-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  draft: "bg-zinc-100 text-zinc-700 border-zinc-200",
  suspended: "bg-red-50 text-red-800 border-red-200",
  new: "bg-amber-50 text-amber-800 border-amber-200",
  in_progress: "bg-sky-50 text-sky-800 border-sky-200",
  resolved: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

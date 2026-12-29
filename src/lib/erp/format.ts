const rupee = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const plain = new Intl.NumberFormat("en-IN");

export const inr = (n: number) => rupee.format(Math.round(n));
export const num = (n: number) => plain.format(n);

/** Compact Indian units for chart axes: ₹4.5L, ₹12K. */
export function inrShort(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  const trim = (v: number) => String(Number(v.toFixed(v < 10 ? 1 : 0)));
  if (a >= 1e7) return `${sign}₹${trim(a / 1e7)}Cr`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5)}L`;
  if (a >= 1e3) return `${sign}₹${trim(a / 1e3)}K`;
  return `${sign}₹${Math.round(a)}`;
}

/* Dates are plain "YYYY-MM-DD" strings in local time, so they sort and compare as text. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const p2 = (n: number) => String(n).padStart(2, "0");

export const toIso = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const todayIso = () => toIso(new Date());

function parts(iso: string): [number, number, number] {
  const [y = 1970, m = 1, d = 1] = iso.slice(0, 10).split("-").map(Number);
  return [y, m, d];
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = parts(iso);
  return toIso(new Date(y, m - 1, d + days));
}

/** Moves by whole months, keeping to the last day when the target month is shorter. */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = parts(iso);
  const last = new Date(y, m + months, 0).getDate();
  return toIso(new Date(y, m - 1 + months, Math.min(d, last)));
}

export function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = parts(from);
  const [y2, m2, d2] = parts(to);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5);
}

export function fmtDate(iso: string): string {
  if (!iso) return "—";
  const [y, m, d] = parts(iso);
  return `${p2(d)} ${MONTHS[m - 1] ?? ""} ${y}`;
}

export const monthKey = (iso: string) => iso.slice(0, 7);
export const monthLabel = (key: string) => {
  const [y, m] = parts(`${key}-01`);
  return `${MONTHS[m - 1] ?? ""} ${y}`;
};
export const monthShort = (key: string) => {
  const [y, m] = parts(`${key}-01`);
  return `${MONTHS[m - 1] ?? ""} ${String(y).slice(2)}`;
};
export const monthEnd = (key: string) => {
  const [y, m] = parts(`${key}-01`);
  return toIso(new Date(y, m, 0));
};

/** The last `count` month keys, oldest first, ending with the month of `today`. */
export function lastMonths(today: string, count: number): string[] {
  const first = `${monthKey(today)}-01`;
  return Array.from({ length: count }, (_, i) => monthKey(addMonths(first, i - count + 1)));
}

export function relativeDue(due: string, today: string): string {
  const d = daysBetween(today, due);
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  if (d > 1) return `In ${d} days`;
  return d === -1 ? "1 day late" : `${-d} days late`;
}

export function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  const days = Math.round(mins / 1440);
  return days < 30 ? `${days} d ago` : fmtDate(toIso(new Date(iso)));
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

const ONES =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

function below1000(n: number): string {
  if (n < 20) return ONES[n] ?? "";
  if (n < 100) {
    const rest = n % 10;
    return `${TENS[Math.floor(n / 10)] ?? ""}${rest ? ` ${ONES[rest] ?? ""}` : ""}`;
  }
  const rest = n % 100;
  return `${ONES[Math.floor(n / 100)] ?? ""} hundred${rest ? ` ${below1000(rest)}` : ""}`;
}

/** Amount in words using lakh and crore, for receipts. */
export function rupeesInWords(amount: number): string {
  let n = Math.round(amount);
  if (n === 0) return "Rupees zero only";
  const out: string[] = [];
  const units: [number, string][] = [
    [1e7, "crore"],
    [1e5, "lakh"],
    [1e3, "thousand"],
  ];
  for (const [size, label] of units) {
    const q = Math.floor(n / size);
    if (q) out.push(`${q >= 1000 ? num(q) : below1000(q)} ${label}`);
    n %= size;
  }
  if (n) out.push(below1000(n));
  return `Rupees ${out.join(" ")} only`;
}

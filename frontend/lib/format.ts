/**
 * "1500.00" -> "Rs. 1,500.00". Works on the string the API sends, so large
 * amounts never pass through floating point.
 */
export function formatMoney(value: string | number | null | undefined): string {
  const text = typeof value === "number" ? value.toFixed(2) : (value ?? "0");
  const negative = text.trim().startsWith("-");
  const [whole = "0", fraction = ""] = text.replace("-", "").trim().split(".");
  const grouped = whole
    .replace(/^0+(?=\d)/, "")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const cents = fraction.padEnd(2, "0").slice(0, 2);
  return `${negative ? "-" : ""}Rs. ${grouped}.${cents}`;
}

/** "2026-12-15T00:00:00.000Z" -> "2026-12-15" */
export function formatDate(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : "-";
}

/** Today in the browser's time zone as YYYY-MM-DD. */
export function todayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** The date `days` from `iso` (YYYY-MM-DD), as YYYY-MM-DD. */
export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function fullName(person: { firstName: string; lastName: string }) {
  return `${person.firstName} ${person.lastName}`;
}

/** "BANK_TRANSFER" -> "Bank transfer" */
export function humanize(value: string): string {
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

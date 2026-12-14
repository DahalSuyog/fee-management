// Integer-cents helpers for amounts typed into forms, so totals and limits
// are computed exactly (no 0.1 + 0.2 = 0.30000000000000004).

const AMOUNT_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

/** "1500.5" -> 150050; null when it isn't a plain amount with <= 2 decimals. */
export function toCents(value: string): number | null {
  const match = value.trim().match(AMOUNT_PATTERN);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

/** 150050 -> "1500.50" */
export function fromCents(cents: number): string {
  const whole = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  return `${whole}.${rest}`;
}

import { Prisma } from '../../generated/prisma/client.js';

/** Formats a Decimal (or null) as a 2-decimal string, e.g. "1500.00". */
export function toMoney(value: Prisma.Decimal | null | undefined): string {
  return (value ?? new Prisma.Decimal(0)).toFixed(2);
}

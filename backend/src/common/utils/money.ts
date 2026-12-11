import { Prisma } from '../../generated/prisma/client.js';

type MoneyInput = Prisma.Decimal | string | number;

/** Formats a Decimal (or null) as a 2-decimal string, e.g. "1500.00". */
export function toMoney(value: Prisma.Decimal | null | undefined): string {
  return (value ?? new Prisma.Decimal(0)).toFixed(2);
}

/**
 * Adds amounts with Decimal arithmetic (never JS floats, where
 * 0.1 + 0.2 = 0.30000000000000004) and rounds the result to cents.
 */
export function sumMoney(values: MoneyInput[]): Prisma.Decimal {
  return values
    .reduce<Prisma.Decimal>(
      (sum, value) => sum.plus(new Prisma.Decimal(value)),
      new Prisma.Decimal(0),
    )
    .toDecimalPlaces(2);
}

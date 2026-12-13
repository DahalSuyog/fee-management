import { InvoiceStatus, Prisma } from '../generated/prisma/client.js';

/** Anything Prisma's Decimal can be built from: a Decimal, "1500.00" or 1500. */
export type MoneyValue = Prisma.Decimal | string | number;

const toDecimal = (value: MoneyValue) => new Prisma.Decimal(value);

/**
 * paid = 0          -> UNPAID
 * 0 < paid < total  -> PARTIAL
 * paid = total      -> PAID
 */
export function calculateInvoiceStatus(
  total: MoneyValue,
  paid: MoneyValue,
): InvoiceStatus {
  const paidAmount = toDecimal(paid);
  if (paidAmount.lte(0)) return InvoiceStatus.UNPAID;
  if (paidAmount.gte(toDecimal(total))) return InvoiceStatus.PAID;
  return InvoiceStatus.PARTIAL;
}

/** Outstanding balance: total - paid. */
export function calculateBalance(
  total: MoneyValue,
  paid: MoneyValue,
): Prisma.Decimal {
  return toDecimal(total).minus(toDecimal(paid));
}

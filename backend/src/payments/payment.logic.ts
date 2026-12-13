import { BadRequestException } from '@nestjs/common';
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

/**
 * Throws BadRequestException unless the amount is a positive number with at
 * most 2 decimal places that does not exceed the outstanding balance.
 */
export function validatePaymentAmount(
  amount: MoneyValue,
  balance: MoneyValue,
): void {
  let value: Prisma.Decimal;
  try {
    value = toDecimal(amount);
  } catch {
    throw new BadRequestException('Payment amount must be a valid number');
  }
  if (!value.isFinite()) {
    throw new BadRequestException('Payment amount must be a valid number');
  }
  if (value.lte(0)) {
    throw new BadRequestException('Payment amount must be greater than 0');
  }
  if (value.decimalPlaces() > 2) {
    throw new BadRequestException(
      'Payment amount can have at most 2 decimal places',
    );
  }

  const outstanding = toDecimal(balance);
  if (value.gt(outstanding)) {
    throw new BadRequestException(
      `Payment of Rs. ${value.toFixed(2)} exceeds the outstanding balance of Rs. ${outstanding.toFixed(2)}`,
    );
  }
}

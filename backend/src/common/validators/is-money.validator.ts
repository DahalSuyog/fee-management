import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';

// Up to 10 whole digits (fits Decimal(12, 2)) and at most 2 decimals, > 0.
const MONEY_PATTERN = /^(?!0+(\.0{1,2})?$)\d{1,10}(\.\d{1,2})?$/;

/**
 * Accepts a positive amount as a number (1500.5) or a string ("1500.50")
 * with at most 2 decimal places, and hands it on as a string so it can go
 * straight into a Prisma Decimal without floating-point rounding.
 */
export function IsMoney() {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'number' ? String(value) : value,
    ),
    Matches(MONEY_PATTERN, {
      message: ({ property }) =>
        `${property} must be a positive amount with at most 2 decimal places`,
    }),
  );
}

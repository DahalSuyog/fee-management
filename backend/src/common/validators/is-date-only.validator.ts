import { applyDecorators } from '@nestjs/common';
import { IsISO8601, Matches } from 'class-validator';

/** A calendar date in YYYY-MM-DD form that actually exists (no 2026-02-30). */
export function IsDateOnly() {
  return applyDecorators(
    Matches(/^\d{4}-\d{2}-\d{2}$/, {
      message: ({ property }) =>
        `${property} must be a date in YYYY-MM-DD form`,
    }),
    IsISO8601(
      { strict: true },
      { message: ({ property }) => `${property} must be a valid date` },
    ),
  );
}

/** Parses YYYY-MM-DD as midnight UTC, the value Prisma stores in a DATE column. */
export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

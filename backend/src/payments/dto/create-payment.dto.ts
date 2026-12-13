import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { TrimToNull } from '../../common/transformers/string.transformers.js';
import { IsDateOnly } from '../../common/validators/is-date-only.validator.js';
import { IsMoney } from '../../common/validators/is-money.validator.js';
import { PaymentMethod } from '../../generated/prisma/client.js';

export class CreatePaymentDto {
  @IsMoney()
  amount: string;

  @IsEnum(PaymentMethod, {
    message: `method must be one of: ${Object.values(PaymentMethod).join(', ')}`,
  })
  method: PaymentMethod;

  /** Cheque number, bank or gateway transaction id, receipt number... */
  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string | null;

  /** Defaults to today. */
  @IsOptional()
  @IsDateOnly()
  paidAt?: string;

  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

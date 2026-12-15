import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { TrimToNull } from '../../common/transformers/string.transformers.js';
import { IsDateOnly } from '../../common/validators/is-date-only.validator.js';
import { IsMoney } from '../../common/validators/is-money.validator.js';
import { PaymentMethod } from '../../generated/prisma/client.js';

export class CreatePaymentDto {
  @ApiProperty({
    description:
      'Positive, at most 2 decimals, and not more than the invoice balance',
    example: '2500.00',
    type: String,
  })
  @IsMoney()
  amount: string;

  @ApiProperty({
    enum: PaymentMethod,
    enumName: 'PaymentMethod',
    example: PaymentMethod.CASH,
  })
  @IsEnum(PaymentMethod, {
    message: `method must be one of: ${Object.values(PaymentMethod).join(', ')}`,
  })
  method: PaymentMethod;

  @ApiPropertyOptional({
    description:
      'Cheque number, bank or gateway transaction id, receipt number',
    example: 'RCPT-1042',
    maxLength: 100,
    nullable: true,
  })
  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string | null;

  @ApiPropertyOptional({
    description: 'Defaults to today',
    example: '2026-12-13',
    format: 'date',
  })
  @IsOptional()
  @IsDateOnly()
  paidAt?: string;

  @ApiPropertyOptional({
    example: 'Paid by father at the counter',
    maxLength: 500,
    nullable: true,
  })
  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

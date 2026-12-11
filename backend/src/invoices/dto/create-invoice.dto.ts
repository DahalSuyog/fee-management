import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { TrimToNull } from '../../common/transformers/string.transformers.js';
import { IsDateOnly } from '../../common/validators/is-date-only.validator.js';
import { IsMoney } from '../../common/validators/is-money.validator.js';

export class CreateInvoiceItemDto {
  @IsUUID()
  feeCategoryId: string;

  /** Defaults to the fee category's name. */
  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string | null;

  /** Defaults to the fee category's defaultAmount. */
  @IsOptional()
  @IsMoney()
  amount?: string;
}

export class CreateInvoiceDto {
  @IsUUID()
  studentId: string;

  @IsDateOnly()
  issueDate: string;

  @IsDateOnly()
  dueDate: string;

  @TrimToNull()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'An invoice needs at least one item' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceItemDto)
  items: CreateInvoiceItemDto[];
}

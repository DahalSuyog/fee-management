import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { Trim } from '../../common/transformers/string.transformers.js';
import { InvoiceStatus } from '../../generated/prisma/client.js';

export class ListInvoicesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(InvoiceStatus)
  status?: InvoiceStatus;

  @IsOptional()
  @IsUUID()
  studentId?: string;

  /** Matches the invoice number, or the student's name or code. */
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

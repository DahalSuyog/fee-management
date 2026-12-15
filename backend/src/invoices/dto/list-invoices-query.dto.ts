import { ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiPropertyOptional({
    enum: InvoiceStatus,
    enumName: 'InvoiceStatus',
    example: InvoiceStatus.PARTIAL,
  })
  @IsOptional()
  @IsEnum(InvoiceStatus)
  status?: InvoiceStatus;

  @ApiPropertyOptional({ example: '0b2e64b7-d304-44ca-9654-a1ac28896e37' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    description: "Matches the invoice number, or the student's name or code",
    example: 'INV-2026-0001',
  })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

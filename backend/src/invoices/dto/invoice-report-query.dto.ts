import { ApiProperty, PickType } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { ListInvoicesQueryDto } from './list-invoices-query.dto.js';

export const REPORT_FORMATS = ['xlsx', 'pdf'] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

/** The filters of the invoices list, without pagination. */
export class InvoiceReportQueryDto extends PickType(ListInvoicesQueryDto, [
  'status',
  'search',
] as const) {
  @ApiProperty({ enum: REPORT_FORMATS, example: 'xlsx' })
  @IsIn(REPORT_FORMATS)
  format: ReportFormat;
}

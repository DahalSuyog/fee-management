import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto.js';
import { InvoiceStatus } from '../../generated/prisma/client.js';
import { PaymentResponseDto } from '../../payments/dto/payment-response.dto.js';
import { StudentSummaryDto } from '../../students/dto/student-response.dto.js';

export class InvoiceStudentDto extends StudentSummaryDto {
  @ApiProperty({ example: 'Grade 5' })
  className: string;

  @ApiProperty({ example: 'A', nullable: true, type: String })
  section: string | null;
}

export class InvoiceResponseDto {
  @ApiProperty({ example: '22504b59-4490-4e37-8ec7-9be83121c8a5' })
  id: string;

  @ApiProperty({ example: 'INV-2026-0001' })
  invoiceNumber: string;

  @ApiProperty({ example: '0b2e64b7-d304-44ca-9654-a1ac28896e37' })
  studentId: string;

  @ApiProperty({ example: '2026-12-01T00:00:00.000Z' })
  issueDate: Date;

  @ApiProperty({ example: '2026-12-31T00:00:00.000Z' })
  dueDate: Date;

  @ApiProperty({ example: '6500.00', description: 'Sum of the item amounts' })
  totalAmount: string;

  @ApiProperty({ example: '2000.00' })
  paidAmount: string;

  @ApiProperty({ example: '4500.00', description: 'totalAmount - paidAmount' })
  balance: string;

  @ApiProperty({ enum: InvoiceStatus, enumName: 'InvoiceStatus' })
  status: InvoiceStatus;

  @ApiProperty({ example: 'December fees', nullable: true, type: String })
  notes: string | null;

  @ApiProperty({ example: '2026-12-11T13:45:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-11T13:45:00.000Z' })
  updatedAt: Date;
}

export class InvoiceListItemDto extends InvoiceResponseDto {
  @ApiProperty({ type: InvoiceStudentDto })
  student: InvoiceStudentDto;
}

export class InvoiceItemResponseDto {
  @ApiProperty({ example: 'a06dc212-95fa-4d96-86e0-158caac5732f' })
  id: string;

  @ApiProperty({ example: '22504b59-4490-4e37-8ec7-9be83121c8a5' })
  invoiceId: string;

  @ApiProperty({ example: 'f971568d-76cf-47da-bbd3-3538ba06369b' })
  feeCategoryId: string;

  @ApiProperty({ example: 'Tuition' })
  description: string;

  @ApiProperty({ example: '5000.00' })
  amount: string;
}

class FeeCategoryRefDto {
  @ApiProperty({ example: 'f971568d-76cf-47da-bbd3-3538ba06369b' })
  id: string;

  @ApiProperty({ example: 'Tuition' })
  name: string;
}

export class InvoiceDetailItemDto extends InvoiceItemResponseDto {
  @ApiProperty({ type: FeeCategoryRefDto })
  feeCategory: FeeCategoryRefDto;
}

export class CreatedInvoiceResponseDto extends InvoiceResponseDto {
  @ApiProperty({ type: [InvoiceItemResponseDto] })
  items: InvoiceItemResponseDto[];
}

export class InvoiceDetailResponseDto extends InvoiceResponseDto {
  @ApiProperty({ type: InvoiceStudentDto })
  student: InvoiceStudentDto;

  @ApiProperty({ type: [InvoiceDetailItemDto] })
  items: InvoiceDetailItemDto[];

  @ApiPropertyOptional({
    type: [PaymentResponseDto],
    description: 'Newest first',
  })
  payments: PaymentResponseDto[];
}

export class PaginatedInvoicesResponseDto {
  @ApiProperty({ type: [InvoiceListItemDto] })
  data: InvoiceListItemDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

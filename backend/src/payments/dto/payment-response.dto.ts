import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto.js';
import { PaymentMethod } from '../../generated/prisma/client.js';
import { StudentSummaryDto } from '../../students/dto/student-response.dto.js';

export class PaymentResponseDto {
  @ApiProperty({ example: '46b8ee05-3c6a-4a6f-80af-282cc5346145' })
  id: string;

  @ApiProperty({ example: '22504b59-4490-4e37-8ec7-9be83121c8a5' })
  invoiceId: string;

  @ApiProperty({ example: '2500.00' })
  amount: string;

  @ApiProperty({ enum: PaymentMethod, enumName: 'PaymentMethod' })
  method: PaymentMethod;

  @ApiProperty({ example: 'RCPT-1042', nullable: true, type: String })
  reference: string | null;

  @ApiProperty({ example: '2026-12-13T00:00:00.000Z' })
  paidAt: Date;

  @ApiProperty({
    example: 'Paid by father at the counter',
    nullable: true,
    type: String,
  })
  note: string | null;

  @ApiProperty({ example: '2026-12-13T10:20:00.000Z' })
  createdAt: Date;
}

class PaymentInvoiceRefDto {
  @ApiProperty({ example: '22504b59-4490-4e37-8ec7-9be83121c8a5' })
  id: string;

  @ApiProperty({ example: 'INV-2026-0001' })
  invoiceNumber: string;
}

class PaymentInvoiceWithStudentDto extends PaymentInvoiceRefDto {
  @ApiProperty({ type: StudentSummaryDto })
  student: StudentSummaryDto;
}

/** A payment with the invoice it belongs to (student payments list). */
export class StudentPaymentResponseDto extends PaymentResponseDto {
  @ApiProperty({ type: PaymentInvoiceRefDto })
  invoice: PaymentInvoiceRefDto;
}

/** A payment with its invoice and student (all-payments list, dashboard). */
export class PaymentWithInvoiceResponseDto extends PaymentResponseDto {
  @ApiProperty({ type: PaymentInvoiceWithStudentDto })
  invoice: PaymentInvoiceWithStudentDto;
}

export class PaginatedPaymentsResponseDto {
  @ApiProperty({ type: [PaymentWithInvoiceResponseDto] })
  data: PaymentWithInvoiceResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

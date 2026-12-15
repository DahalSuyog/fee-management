import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto.js';
import { StudentStatus } from '../../generated/prisma/client.js';

export class StudentResponseDto {
  @ApiProperty({ example: '0b2e64b7-d304-44ca-9654-a1ac28896e37' })
  id: string;

  @ApiProperty({ example: 'STU-0001' })
  studentCode: string;

  @ApiProperty({ example: 'Aarav' })
  firstName: string;

  @ApiProperty({ example: 'Sharma' })
  lastName: string;

  @ApiProperty({ example: 'Grade 5' })
  className: string;

  @ApiProperty({ example: 'A', nullable: true, type: String })
  section: string | null;

  @ApiProperty({ example: 'Ramesh Sharma' })
  guardianName: string;

  @ApiProperty({ example: '9841000001' })
  guardianPhone: string;

  @ApiProperty({
    example: 'aarav.sharma@example.com',
    nullable: true,
    type: String,
  })
  email: string | null;

  @ApiProperty({
    example: 'Baneshwor, Kathmandu',
    nullable: true,
    type: String,
  })
  address: string | null;

  @ApiProperty({ enum: StudentStatus, enumName: 'StudentStatus' })
  status: StudentStatus;

  @ApiProperty({ example: '2026-12-10T09:15:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-10T09:15:00.000Z' })
  updatedAt: Date;
}

export class InvoiceSummaryDto {
  @ApiProperty({ example: 3 })
  invoiceCount: number;

  @ApiProperty({ example: '15000.00', description: 'Sum of invoice totals' })
  totalInvoiced: string;

  @ApiProperty({ example: '9000.00', description: 'Sum of amounts paid' })
  totalPaid: string;

  @ApiProperty({ example: '6000.00', description: 'totalInvoiced - totalPaid' })
  balance: string;
}

export class StudentDetailResponseDto extends StudentResponseDto {
  @ApiProperty({ type: InvoiceSummaryDto })
  invoiceSummary: InvoiceSummaryDto;
}

export class PaginatedStudentsResponseDto {
  @ApiProperty({ type: [StudentResponseDto] })
  data: StudentResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

/** The student fields embedded in invoices and payments. */
export class StudentSummaryDto {
  @ApiProperty({ example: '0b2e64b7-d304-44ca-9654-a1ac28896e37' })
  id: string;

  @ApiProperty({ example: 'STU-0001' })
  studentCode: string;

  @ApiProperty({ example: 'Aarav' })
  firstName: string;

  @ApiProperty({ example: 'Sharma' })
  lastName: string;
}

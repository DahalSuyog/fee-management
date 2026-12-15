import { ApiProperty } from '@nestjs/swagger';
import { PaymentWithInvoiceResponseDto } from '../../payments/dto/payment-response.dto.js';

export class InvoicesByStatusDto {
  @ApiProperty({ example: 8 })
  UNPAID: number;

  @ApiProperty({ example: 6 })
  PARTIAL: number;

  @ApiProperty({ example: 11 })
  PAID: number;
}

export class DashboardStatsDto {
  @ApiProperty({ example: 20 })
  totalStudents: number;

  @ApiProperty({ example: 18 })
  activeStudents: number;

  @ApiProperty({ example: '185000.00', description: 'Sum of invoice totals' })
  totalInvoiced: string;

  @ApiProperty({ example: '112500.00', description: 'Sum of amounts paid' })
  totalCollected: string;

  @ApiProperty({ example: '72500.00', description: 'Invoiced - collected' })
  totalOutstanding: string;

  @ApiProperty({ type: InvoicesByStatusDto })
  invoicesByStatus: InvoicesByStatusDto;

  @ApiProperty({
    type: [PaymentWithInvoiceResponseDto],
    description: 'The 5 most recently recorded payments',
  })
  recentPayments: PaymentWithInvoiceResponseDto[];
}

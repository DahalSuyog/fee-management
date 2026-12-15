import { ApiProperty } from '@nestjs/swagger';
import { InvoiceResponseDto } from '../../invoices/dto/invoice-response.dto.js';
import { PaymentResponseDto } from './payment-response.dto.js';

export class RecordPaymentResponseDto {
  @ApiProperty({ type: PaymentResponseDto })
  payment: PaymentResponseDto;

  @ApiProperty({
    type: InvoiceResponseDto,
    description: 'The invoice with its new paidAmount, balance and status',
  })
  invoice: InvoiceResponseDto;
}

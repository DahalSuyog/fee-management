import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import {
  ApiAuthErrors,
  ApiIdErrors,
  ApiNotFound,
  ApiValidationError,
} from '../common/swagger/api-errors.decorator.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import {
  PaginatedPaymentsResponseDto,
  PaymentResponseDto,
} from './dto/payment-response.dto.js';
import { RecordPaymentResponseDto } from './dto/record-payment-response.dto.js';
import { PaymentsService } from './payments.service.js';

@ApiTags('Payments')
@ApiBearerAuth()
@ApiAuthErrors()
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('payments')
  @ApiOperation({ summary: 'List all payments (paginated, newest first)' })
  @ApiOkResponse({ type: PaginatedPaymentsResponseDto })
  @ApiValidationError('Invalid query parameters')
  findAll(@Query() query: PaginationQueryDto) {
    return this.paymentsService.findAll(query);
  }

  @Get('invoices/:id/payments')
  @ApiOperation({ summary: "List an invoice's payments (newest first)" })
  @ApiParam({ name: 'id', description: 'Invoice id (UUID)' })
  @ApiOkResponse({ type: [PaymentResponseDto] })
  @ApiIdErrors('Invoice')
  findByInvoice(@Param('id', ParseUUIDPipe) invoiceId: string) {
    return this.paymentsService.findByInvoice(invoiceId);
  }

  @Post('invoices/:id/payments')
  @ApiOperation({
    summary: 'Record a payment on an invoice',
    description:
      "The amount must be > 0, have at most 2 decimals and not exceed the invoice's balance. " +
      "Updates the invoice's paidAmount and status (UNPAID / PARTIAL / PAID) in the same transaction.",
  })
  @ApiParam({ name: 'id', description: 'Invoice id (UUID)' })
  @ApiCreatedResponse({ type: RecordPaymentResponseDto })
  @ApiValidationError(
    'Invalid body, overpayment, or the invoice is already PAID',
  )
  @ApiNotFound('Invoice not found')
  create(
    @Param('id', ParseUUIDPipe) invoiceId: string,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.paymentsService.create(invoiceId, dto);
  }
}

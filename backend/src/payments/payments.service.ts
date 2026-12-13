import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus } from '../generated/prisma/client.js';
import { parseDateOnly } from '../common/validators/is-date-only.validator.js';
import { toInvoiceResponse } from '../invoices/invoice.mapper.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import {
  calculateBalance,
  calculateInvoiceStatus,
  validatePaymentAmount,
} from './payment.logic.js';
import { toPaymentResponse } from './payment.mapper.js';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(invoiceId: string, dto: CreatePaymentDto) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestException(
        `Invoice ${invoice.invoiceNumber} is already fully paid`,
      );
    }
    validatePaymentAmount(
      dto.amount,
      calculateBalance(invoice.totalAmount, invoice.paidAmount),
    );

    const payment = await this.prisma.payment.create({
      data: {
        invoiceId,
        amount: dto.amount,
        method: dto.method,
        reference: dto.reference,
        note: dto.note,
        paidAt: dto.paidAt ? parseDateOnly(dto.paidAt) : today(),
      },
    });
    const paidAmount = invoice.paidAmount.plus(payment.amount);
    const updated = await this.prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        paidAmount,
        status: calculateInvoiceStatus(invoice.totalAmount, paidAmount),
      },
    });

    return {
      payment: toPaymentResponse(payment),
      invoice: toInvoiceResponse(updated),
    };
  }
}

/** Today's date in the server's local time zone, as a DATE value. */
function today(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

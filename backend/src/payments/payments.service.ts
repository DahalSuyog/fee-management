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

  /**
   * Records a payment in one transaction: lock and re-read the invoice,
   * validate the amount against the current balance, save the payment and
   * update paidAmount + status. Two payments on the same invoice at the same
   * time are applied one after the other, so they can't overpay it together.
   */
  async create(invoiceId: string, dto: CreatePaymentDto) {
    return this.prisma.$transaction(async (tx) => {
      // Row lock held until the transaction ends.
      await tx.$executeRaw`SELECT id FROM invoices WHERE id = ${invoiceId}::uuid FOR UPDATE`;
      const invoice = await tx.invoice.findUnique({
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

      const payment = await tx.payment.create({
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
      const updated = await tx.invoice.update({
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
    });
  }
}

/** Today's date in the server's local time zone, as a DATE value. */
function today(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

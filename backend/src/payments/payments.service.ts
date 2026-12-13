import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus, Prisma } from '../generated/prisma/client.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { paginate, paginationArgs } from '../common/utils/paginate.js';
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

const newestFirst: Prisma.PaymentOrderByWithRelationInput[] = [
  { paidAt: 'desc' },
  { createdAt: 'desc' },
];

const invoiceSummaryInclude = {
  invoice: {
    select: {
      id: true,
      invoiceNumber: true,
      student: {
        select: {
          id: true,
          studentCode: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  },
} satisfies Prisma.PaymentInclude;

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PaginationQueryDto) {
    const { page, limit } = query;
    const [payments, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        include: invoiceSummaryInclude,
        orderBy: newestFirst,
        ...paginationArgs(page, limit),
      }),
      this.prisma.payment.count(),
    ]);
    return paginate(payments.map(toPaymentResponse), total, page, limit);
  }

  async findByInvoice(invoiceId: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      select: { id: true },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');

    const payments = await this.prisma.payment.findMany({
      where: { invoiceId },
      orderBy: newestFirst,
    });
    return payments.map(toPaymentResponse);
  }

  async findByStudent(studentId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const payments = await this.prisma.payment.findMany({
      where: { invoice: { studentId } },
      include: { invoice: { select: { id: true, invoiceNumber: true } } },
      orderBy: newestFirst,
    });
    return payments.map(toPaymentResponse);
  }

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

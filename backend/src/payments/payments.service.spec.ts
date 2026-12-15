import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  InvoiceStatus,
  PaymentMethod,
  Prisma,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import { PaymentsService } from './payments.service.js';

/** What the service passes to payment.create (a plain object). */
type PaymentData = Omit<CreatePaymentDto, 'paidAt'> & {
  invoiceId: string;
  paidAt: Date;
};

const INVOICE_ID = '7a781661-b941-4942-b6ac-28ec7eb013e6';

interface FakeInvoice {
  id: string;
  invoiceNumber: string;
  totalAmount: Prisma.Decimal;
  paidAmount: Prisma.Decimal;
  status: InvoiceStatus;
}

/**
 * A small in-memory stand-in for Prisma: one invoice whose paidAmount and
 * status change when the service updates it, like the real table would.
 */
function createPrismaMock(invoice: FakeInvoice | null) {
  let paymentCount = 0;

  const tx = {
    $executeRaw: vi.fn().mockResolvedValue(1),
    invoice: {
      findUnique: vi.fn(async () => (invoice ? { ...invoice } : null)),
      update: vi.fn(
        async ({
          data,
        }: {
          data: Partial<FakeInvoice>;
        }): Promise<FakeInvoice> => {
          Object.assign(invoice!, data);
          return { ...invoice! };
        },
      ),
    },
    payment: {
      create: vi.fn(async ({ data }: { data: PaymentData }) => ({
        id: `payment-${++paymentCount}`,
        ...data,
        amount: new Prisma.Decimal(data.amount),
        createdAt: new Date(),
      })),
    },
  };

  const prisma = {
    $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx };
}

function makeInvoice(total: string, paid = '0'): FakeInvoice {
  const totalAmount = new Prisma.Decimal(total);
  const paidAmount = new Prisma.Decimal(paid);
  return {
    id: INVOICE_ID,
    invoiceNumber: 'INV-2026-0001',
    totalAmount,
    paidAmount,
    status: paidAmount.isZero()
      ? InvoiceStatus.UNPAID
      : paidAmount.gte(totalAmount)
        ? InvoiceStatus.PAID
        : InvoiceStatus.PARTIAL,
  };
}

const pay = (amount: string): CreatePaymentDto => ({
  amount,
  method: PaymentMethod.CASH,
});

async function createService(invoice: FakeInvoice | null) {
  const { prisma, tx } = createPrismaMock(invoice);
  const moduleRef = await Test.createTestingModule({
    providers: [PaymentsService, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return { service: moduleRef.get(PaymentsService), prisma, tx };
}

describe('PaymentsService.create', () => {
  it('marks the invoice PAID after two partial payments that add up to the total', async () => {
    const invoice = makeInvoice('5000.00');
    const { service, prisma } = await createService(invoice);

    const first = await service.create(INVOICE_ID, pay('2000.00'));
    expect(first.payment.amount).toBe('2000.00');
    expect(first.invoice.status).toBe(InvoiceStatus.PARTIAL);
    expect(first.invoice.paidAmount).toBe('2000.00');
    expect(first.invoice.balance).toBe('3000.00');

    const second = await service.create(INVOICE_ID, pay('3000.00'));
    expect(second.invoice.status).toBe(InvoiceStatus.PAID);
    expect(second.invoice.paidAmount).toBe('5000.00');
    expect(second.invoice.balance).toBe('0.00');

    // Each payment runs in its own transaction.
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('handles cents without floating-point drift', async () => {
    const invoice = makeInvoice('0.30');
    const { service } = await createService(invoice);

    await service.create(INVOICE_ID, pay('0.10'));
    const result = await service.create(INVOICE_ID, pay('0.20'));

    expect(result.invoice.status).toBe(InvoiceStatus.PAID);
    expect(result.invoice.balance).toBe('0.00');
  });

  it('rejects a payment larger than the balance left after a partial payment', async () => {
    const invoice = makeInvoice('5000.00');
    const { service, tx } = await createService(invoice);

    await service.create(INVOICE_ID, pay('2000.00'));
    await expect(service.create(INVOICE_ID, pay('3000.01'))).rejects.toThrow(
      BadRequestException,
    );

    // Nothing was saved for the rejected payment.
    expect(tx.payment.create).toHaveBeenCalledTimes(1);
    expect(invoice.paidAmount.toFixed(2)).toBe('2000.00');
    expect(invoice.status).toBe(InvoiceStatus.PARTIAL);
  });

  it('rejects a payment on an invoice that is already PAID', async () => {
    const invoice = makeInvoice('5000.00', '5000.00');
    const { service, tx } = await createService(invoice);

    await expect(service.create(INVOICE_ID, pay('1.00'))).rejects.toThrow(
      'Invoice INV-2026-0001 is already fully paid',
    );
    expect(tx.payment.create).not.toHaveBeenCalled();
    expect(tx.invoice.update).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when the invoice does not exist', async () => {
    const { service, tx } = await createService(null);

    await expect(service.create(INVOICE_ID, pay('100.00'))).rejects.toThrow(
      NotFoundException,
    );
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it('locks and re-reads the invoice inside the transaction', async () => {
    const invoice = makeInvoice('1000.00');
    const { service, tx } = await createService(invoice);

    await service.create(INVOICE_ID, pay('100.00'));

    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.invoice.findUnique).toHaveBeenCalledWith({
      where: { id: INVOICE_ID },
    });
  });
});

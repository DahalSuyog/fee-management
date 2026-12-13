import { Injectable } from '@nestjs/common';
import { InvoiceStatus, StudentStatus } from '../generated/prisma/client.js';
import { toMoney } from '../common/utils/money.js';
import { calculateBalance } from '../payments/payment.logic.js';
import { toPaymentResponse } from '../payments/payment.mapper.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats() {
    const [
      totalStudents,
      activeStudents,
      totals,
      statusGroups,
      recentPayments,
    ] = await this.prisma.$transaction([
      this.prisma.student.count(),
      this.prisma.student.count({ where: { status: StudentStatus.ACTIVE } }),
      this.prisma.invoice.aggregate({
        _sum: { totalAmount: true, paidAmount: true },
      }),
      this.prisma.invoice.groupBy({
        by: ['status'],
        _count: { _all: true },
        orderBy: { status: 'asc' },
      }),
      this.prisma.payment.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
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
        },
      }),
    ]);

    const invoicesByStatus: Record<InvoiceStatus, number> = {
      UNPAID: 0,
      PARTIAL: 0,
      PAID: 0,
    };
    for (const group of statusGroups) {
      invoicesByStatus[group.status] = group._count._all;
    }

    const invoiced = totals._sum.totalAmount ?? 0;
    const collected = totals._sum.paidAmount ?? 0;

    return {
      totalStudents,
      activeStudents,
      totalInvoiced: toMoney(totals._sum.totalAmount),
      totalCollected: toMoney(totals._sum.paidAmount),
      totalOutstanding: toMoney(calculateBalance(invoiced, collected)),
      invoicesByStatus,
      recentPayments: recentPayments.map(toPaymentResponse),
    };
  }
}

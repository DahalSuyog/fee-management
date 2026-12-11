import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FeeCategory,
  Prisma,
  StudentStatus,
} from '../generated/prisma/client.js';
import { parseDateOnly } from '../common/validators/is-date-only.validator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateInvoiceDto } from './dto/create-invoice.dto.js';

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateInvoiceDto) {
    const issueDate = parseDateOnly(dto.issueDate);
    const dueDate = parseDateOnly(dto.dueDate);
    if (dueDate < issueDate) {
      throw new BadRequestException('dueDate must be on or after issueDate');
    }

    await this.ensureStudentCanBeInvoiced(dto.studentId);
    const categories = await this.loadActiveCategories(
      dto.items.map((item) => item.feeCategoryId),
    );

    const items = dto.items.map((item) => {
      const category = categories.get(item.feeCategoryId)!;
      const amount = new Prisma.Decimal(item.amount ?? category.defaultAmount);
      if (amount.lte(0)) {
        throw new BadRequestException(
          `Amount for "${category.name}" must be greater than 0`,
        );
      }
      return {
        feeCategoryId: category.id,
        description: item.description ?? category.name,
        amount,
      };
    });

    // The total always comes from the items, never from the client.
    const totalAmount = items.reduce(
      (sum, item) => sum.plus(item.amount),
      new Prisma.Decimal(0),
    );

    const invoiceNumber = await this.nextInvoiceNumber(issueDate);
    return this.prisma.invoice.create({
      data: {
        invoiceNumber,
        studentId: dto.studentId,
        issueDate,
        dueDate,
        notes: dto.notes,
        totalAmount,
        items: { create: items },
      },
      include: { items: true },
    });
  }

  private async ensureStudentCanBeInvoiced(studentId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { status: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    if (student.status !== StudentStatus.ACTIVE) {
      throw new BadRequestException(
        'Inactive students cannot be given new invoices',
      );
    }
  }

  private async loadActiveCategories(ids: string[]) {
    const uniqueIds = [...new Set(ids)];
    const categories = await this.prisma.feeCategory.findMany({
      where: { id: { in: uniqueIds } },
    });
    const byId = new Map<string, FeeCategory>(categories.map((c) => [c.id, c]));

    for (const id of uniqueIds) {
      const category = byId.get(id);
      if (!category)
        throw new NotFoundException(`Fee category ${id} not found`);
      if (!category.isActive) {
        throw new BadRequestException(
          `Fee category "${category.name}" is inactive and cannot be used on new invoices`,
        );
      }
    }
    return byId;
  }

  private async nextInvoiceNumber(issueDate: Date) {
    const year = issueDate.getUTCFullYear();
    const count = await this.prisma.invoice.count({
      where: { invoiceNumber: { startsWith: `INV-${year}-` } },
    });
    return `INV-${year}-${String(count + 1).padStart(4, '0')}`;
  }
}

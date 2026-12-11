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

// Arbitrary key for the Postgres advisory lock that serialises invoice numbers.
const INVOICE_NUMBER_LOCK = 724_001;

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

    return this.prisma.$transaction(async (tx) => {
      const invoiceNumber = await this.nextInvoiceNumber(tx, issueDate);
      return tx.invoice.create({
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

  /**
   * Next number in the INV-<year>-0001 sequence. Runs inside the create
   * transaction and holds an advisory lock until it commits, so two invoices
   * created at the same moment can't get the same number.
   */
  private async nextInvoiceNumber(
    tx: Prisma.TransactionClient,
    issueDate: Date,
  ): Promise<string> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${INVOICE_NUMBER_LOCK})`;

    const year = issueDate.getUTCFullYear();
    const prefix = `INV-${year}-`;
    const [row] = await tx.$queryRaw<{ max: number | null }[]>`
      SELECT MAX(CAST(SUBSTRING("invoiceNumber" FROM ${prefix.length + 1}::int) AS INTEGER)) AS max
      FROM invoices
      WHERE "invoiceNumber" ~ ${`^${prefix}[0-9]+$`}
    `;
    const next = (row?.max ?? 0) + 1;
    return `${prefix}${String(next).padStart(4, '0')}`;
  }
}

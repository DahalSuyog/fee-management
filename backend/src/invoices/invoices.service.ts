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
import { sumMoney } from '../common/utils/money.js';
import { paginate, paginationArgs } from '../common/utils/paginate.js';
import { parseDateOnly } from '../common/validators/is-date-only.validator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateInvoiceDto } from './dto/create-invoice.dto.js';
import { InvoiceReportQueryDto } from './dto/invoice-report-query.dto.js';
import { ListInvoicesQueryDto } from './dto/list-invoices-query.dto.js';
import { toInvoiceResponse } from './invoice.mapper.js';
import { createInvoiceReport } from './report/invoice-report.js';
import { buildInvoicePdf } from './report/invoice-report.pdf.js';
import { buildInvoiceXlsx } from './report/invoice-report.xlsx.js';

type InvoiceFilters = Pick<
  ListInvoicesQueryDto,
  'status' | 'studentId' | 'search'
>;

// Arbitrary key for the Postgres advisory lock that serialises invoice numbers.
const INVOICE_NUMBER_LOCK = 724_001;

const studentSummarySelect = {
  id: true,
  studentCode: true,
  firstName: true,
  lastName: true,
  className: true,
  section: true,
} satisfies Prisma.StudentSelect;

const newestFirst = [
  { createdAt: 'desc' },
  { invoiceNumber: 'desc' },
] satisfies Prisma.InvoiceOrderByWithRelationInput[];

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListInvoicesQueryDto) {
    const { page, limit } = query;
    const where = this.listFilter(query);

    const [invoices, total] = await this.prisma.$transaction([
      this.prisma.invoice.findMany({
        where,
        include: { student: { select: studentSummarySelect } },
        orderBy: newestFirst,
        ...paginationArgs(page, limit),
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return paginate(
      invoices.map((invoice) => toInvoiceResponse(invoice)),
      total,
      page,
      limit,
    );
  }

  /** Every invoice that matches the list filters, as an Excel or PDF file. */
  async createReport(
    { format, ...filters }: InvoiceReportQueryDto,
    observer?: {
      fetched(rows: number): void;
      prepared(report: ReturnType<typeof createInvoiceReport>): void;
      phases?: Record<string, number>;
    },
  ): Promise<Buffer> {
    const report = await this.prepareReport(filters, observer);
    observer?.prepared(report);
    return format === 'xlsx'
      ? buildInvoiceXlsx(report)
      : buildInvoicePdf(report, observer?.phases);
  }

  async prepareReport(
    filters: InvoiceFilters,
    observer?: { fetched(rows: number): void },
  ) {
    const invoices = await this.prisma.invoice.findMany({
      where: this.listFilter(filters),
      include: { student: { select: studentSummarySelect } },
      orderBy: newestFirst,
    });
    observer?.fetched(invoices.length);
    return createInvoiceReport(
      invoices.map((invoice) => toInvoiceResponse(invoice)),
      filters,
    );
  }

  async findOne(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        student: { select: studentSummarySelect },
        items: {
          include: { feeCategory: { select: { id: true, name: true } } },
          orderBy: { description: 'asc' },
        },
        payments: { orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }] },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return toInvoiceResponse(invoice);
  }

  async findByStudent(studentId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const invoices = await this.prisma.invoice.findMany({
      where: { studentId },
      orderBy: [{ issueDate: 'desc' }, { invoiceNumber: 'desc' }],
    });
    return invoices.map((invoice) => toInvoiceResponse(invoice));
  }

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
    const totalAmount = sumMoney(items.map((item) => item.amount));

    const invoice = await this.prisma.$transaction(async (tx) => {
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
    return toInvoiceResponse(invoice);
  }

  /** Shared by the list and the report, so both always match the same rows. */
  private listFilter({
    status,
    studentId,
    search,
  }: InvoiceFilters): Prisma.InvoiceWhereInput {
    return {
      ...(status && { status }),
      ...(studentId && { studentId }),
      ...(search && { AND: this.searchTerms(search) }),
    };
  }

  /** Every word must match the invoice number or the student's name/code. */
  private searchTerms(search: string): Prisma.InvoiceWhereInput[] {
    return search
      .split(/\s+/)
      .filter(Boolean)
      .map((term) => ({
        OR: [
          { invoiceNumber: { contains: term, mode: 'insensitive' } },
          { student: { firstName: { contains: term, mode: 'insensitive' } } },
          { student: { lastName: { contains: term, mode: 'insensitive' } } },
          {
            student: { studentCode: { contains: term, mode: 'insensitive' } },
          },
        ],
      }));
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

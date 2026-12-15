import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { toMoney } from '../common/utils/money.js';
import { paginate, paginationArgs } from '../common/utils/paginate.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { ListStudentsQueryDto } from './dto/list-students-query.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';

const MAX_CODE_ATTEMPTS = 5;

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListStudentsQueryDto) {
    const { page, limit, search, className, status } = query;
    const where: Prisma.StudentWhereInput = {
      ...(className && { className }),
      ...(status && { status }),
      ...(search && { AND: this.searchTerms(search) }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.student.findMany({
        where,
        orderBy: { studentCode: 'asc' },
        ...paginationArgs(page, limit),
      }),
      this.prisma.student.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  /** Every word must match the name, the code or the guardian phone. */
  private searchTerms(search: string): Prisma.StudentWhereInput[] {
    return search
      .split(/\s+/)
      .filter(Boolean)
      .map((term) => ({
        OR: [
          { firstName: { contains: term, mode: 'insensitive' } },
          { lastName: { contains: term, mode: 'insensitive' } },
          { studentCode: { contains: term, mode: 'insensitive' } },
          { guardianPhone: { contains: term } },
        ],
      }));
  }

  async findOne(id: string) {
    const student = await this.prisma.student.findUnique({ where: { id } });
    if (!student) throw new NotFoundException('Student not found');

    const totals = await this.prisma.invoice.aggregate({
      where: { studentId: id },
      _sum: { totalAmount: true, paidAmount: true },
      _count: true,
    });
    const totalInvoiced = totals._sum.totalAmount ?? new Prisma.Decimal(0);
    const totalPaid = totals._sum.paidAmount ?? new Prisma.Decimal(0);

    return {
      ...student,
      invoiceSummary: {
        invoiceCount: totals._count,
        totalInvoiced: toMoney(totalInvoiced),
        totalPaid: toMoney(totalPaid),
        balance: toMoney(totalInvoiced.minus(totalPaid)),
      },
    };
  }

  async create(dto: CreateStudentDto) {
    // Two requests can pick the same next code; the unique index rejects the
    // second one, so retry with a fresh code.
    for (let attempt = 1; ; attempt++) {
      const studentCode = await this.nextStudentCode();
      try {
        return await this.prisma.student.create({
          // The DTO only carries validated fields; copying them is the intent.
          // oxlint-disable-next-line typescript/no-misused-spread
          data: { ...dto, studentCode },
        });
      } catch (error) {
        const duplicateCode =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002';
        if (!duplicateCode || attempt >= MAX_CODE_ATTEMPTS) throw error;
      }
    }
  }

  async update(id: string, dto: UpdateStudentDto) {
    await this.ensureExists(id);
    return this.prisma.student.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.ensureExists(id);
    const invoiceCount = await this.prisma.invoice.count({
      where: { studentId: id },
    });
    if (invoiceCount > 0) {
      throw new ConflictException(
        `This student has ${invoiceCount} invoice(s) and cannot be deleted. Set the student to INACTIVE instead.`,
      );
    }
    await this.prisma.student.delete({ where: { id } });
  }

  private async ensureExists(id: string) {
    const found = await this.prisma.student.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Student not found');
  }

  /** Next code in the STU-0001 sequence, based on the highest number used. */
  private async nextStudentCode(): Promise<string> {
    const [row] = await this.prisma.$queryRaw<{ max: number | null }[]>`
      SELECT MAX(CAST(SUBSTRING("studentCode" FROM 5) AS INTEGER)) AS max
      FROM students
      WHERE "studentCode" ~ '^STU-[0-9]+$'
    `;
    const next = (row?.max ?? 0) + 1;
    return `STU-${String(next).padStart(4, '0')}`;
  }
}

import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import {
  PaymentMethod,
  Prisma,
  PrismaClient,
  StudentStatus,
} from '../src/generated/prisma/client.js';
import { calculateInvoiceStatus } from '../src/payments/payment.logic.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const Decimal = Prisma.Decimal;

// ---------------------------------------------------------------- data ----

const feeCategories = [
  {
    name: 'Tuition',
    description: 'Monthly tuition fee',
    defaultAmount: '5000.00',
  },
  {
    name: 'Admission',
    description: 'One-time admission fee',
    defaultAmount: '10000.00',
  },
  {
    name: 'Exam',
    description: 'Terminal examination fee',
    defaultAmount: '1500.00',
  },
  {
    name: 'Transport',
    description: 'School bus fee',
    defaultAmount: '2000.00',
  },
  {
    name: 'Library',
    description: 'Library and reading room fee',
    defaultAmount: '500.00',
  },
  {
    name: 'Sports',
    description: 'Sports and extracurricular fee',
    defaultAmount: '800.00',
  },
];

// [firstName, lastName, className, section, guardianName, inactive?]
const students: [string, string, string, string, string, boolean?][] = [
  ['Aarav', 'Sharma', 'Grade 1', 'A', 'Ramesh Sharma'],
  ['Sita', 'Karki', 'Grade 1', 'B', 'Gita Karki'],
  ['Bibek', 'Thapa', 'Grade 2', 'A', 'Hari Thapa'],
  ['Anisha', 'Gurung', 'Grade 2', 'A', 'Maya Gurung'],
  ['Prakash', 'Adhikari', 'Grade 3', 'B', 'Krishna Adhikari'],
  ['Srijana', 'Rai', 'Grade 3', 'A', 'Dil Kumari Rai'],
  ['Nabin', 'Shrestha', 'Grade 4', 'A', 'Suresh Shrestha'],
  ['Pooja', 'Maharjan', 'Grade 4', 'B', 'Sunita Maharjan'],
  ['Rohan', 'Basnet', 'Grade 5', 'A', 'Bikash Basnet'],
  ['Kritika', 'Poudel', 'Grade 5', 'A', 'Laxmi Poudel'],
  ['Sujan', 'Tamang', 'Grade 6', 'B', 'Pemba Tamang'],
  ['Asmita', 'KC', 'Grade 6', 'A', 'Raju KC'],
  ['Dipesh', 'Bhandari', 'Grade 7', 'A', 'Ganesh Bhandari'],
  ['Rachana', 'Magar', 'Grade 7', 'B', 'Kamala Magar'],
  ['Sandesh', 'Khadka', 'Grade 8', 'A', 'Narayan Khadka'],
  ['Elina', 'Joshi', 'Grade 8', 'A', 'Sarita Joshi'],
  ['Manish', 'Limbu', 'Grade 9', 'A', 'Dhan Bahadur Limbu'],
  ['Nisha', 'Pandey', 'Grade 9', 'B', 'Usha Pandey'],
  ['Kiran', 'Lama', 'Grade 10', 'A', 'Tenzing Lama', true],
  ['Sabina', 'Chaudhary', 'Grade 10', 'A', 'Ram Chaudhary', true],
];

type FeeName = (typeof feeCategories)[number]['name'];

// What each invoice bills, and how much of it has been paid.
type PaymentPlan = 'none' | 'part' | 'two-parts' | 'full' | 'full-in-two';

interface InvoicePlan {
  student: number; // index into `students`
  issueDate: string;
  fees: FeeName[];
  plan: PaymentPlan;
}

const monthly: FeeName[] = ['Tuition', 'Transport'];
const invoices: InvoicePlan[] = [
  {
    student: 0,
    issueDate: '2026-11-01',
    fees: ['Admission', 'Tuition'],
    plan: 'full',
  },
  { student: 1, issueDate: '2026-11-01', fees: monthly, plan: 'full-in-two' },
  {
    student: 2,
    issueDate: '2026-11-01',
    fees: ['Tuition', 'Library'],
    plan: 'full',
  },
  { student: 3, issueDate: '2026-11-02', fees: monthly, plan: 'part' },
  {
    student: 4,
    issueDate: '2026-11-02',
    fees: ['Tuition', 'Sports'],
    plan: 'full',
  },
  {
    student: 5,
    issueDate: '2026-11-03',
    fees: ['Admission', 'Tuition', 'Transport'],
    plan: 'two-parts',
  },
  { student: 6, issueDate: '2026-11-03', fees: ['Tuition'], plan: 'full' },
  { student: 7, issueDate: '2026-11-04', fees: monthly, plan: 'none' },
  {
    student: 8,
    issueDate: '2026-11-05',
    fees: ['Tuition', 'Library', 'Sports'],
    plan: 'full-in-two',
  },
  { student: 9, issueDate: '2026-11-05', fees: ['Tuition'], plan: 'part' },
  { student: 18, issueDate: '2026-11-06', fees: monthly, plan: 'full' },
  { student: 19, issueDate: '2026-11-06', fees: ['Tuition'], plan: 'none' },
  { student: 10, issueDate: '2026-11-20', fees: ['Exam'], plan: 'full' },
  { student: 11, issueDate: '2026-11-20', fees: ['Exam'], plan: 'full' },
  {
    student: 12,
    issueDate: '2026-11-20',
    fees: ['Exam', 'Library'],
    plan: 'part',
  },
  { student: 0, issueDate: '2026-12-01', fees: monthly, plan: 'part' },
  { student: 1, issueDate: '2026-12-01', fees: ['Tuition'], plan: 'full' },
  { student: 2, issueDate: '2026-12-01', fees: monthly, plan: 'none' },
  {
    student: 13,
    issueDate: '2026-12-01',
    fees: ['Admission', 'Tuition'],
    plan: 'two-parts',
  },
  {
    student: 14,
    issueDate: '2026-12-02',
    fees: ['Tuition', 'Sports'],
    plan: 'none',
  },
  { student: 15, issueDate: '2026-12-02', fees: monthly, plan: 'full-in-two' },
  {
    student: 16,
    issueDate: '2026-12-03',
    fees: ['Tuition', 'Exam'],
    plan: 'part',
  },
  { student: 17, issueDate: '2026-12-03', fees: ['Tuition'], plan: 'none' },
  {
    student: 6,
    issueDate: '2026-12-05',
    fees: ['Tuition', 'Transport', 'Library'],
    plan: 'none',
  },
  { student: 4, issueDate: '2026-12-05', fees: ['Tuition'], plan: 'part' },
];

const methods = [
  PaymentMethod.CASH,
  PaymentMethod.BANK_TRANSFER,
  PaymentMethod.ONLINE,
  PaymentMethod.CHEQUE,
];

// ------------------------------------------------------------- helpers ----

const date = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function addDays(iso: string, days: number) {
  const d = date(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Splits `total` into the payments a plan describes (amounts as Decimals). */
function paymentsFor(plan: PaymentPlan, total: Prisma.Decimal) {
  const half = total.dividedBy(2).toDecimalPlaces(2);
  switch (plan) {
    case 'none':
      return [];
    case 'part':
      return [half];
    case 'two-parts':
      return [
        total.times(0.3).toDecimalPlaces(2),
        total.times(0.3).toDecimalPlaces(2),
      ];
    case 'full':
      return [total];
    case 'full-in-two':
      return [half, total.minus(half)];
  }
}

// --------------------------------------------------------------- steps ----

async function clearTables() {
  // Children first, so foreign keys never block a delete.
  await prisma.payment.deleteMany();
  await prisma.invoiceItem.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.student.deleteMany();
  await prisma.feeCategory.deleteMany();
}

async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set');
  }

  // Start clean: the user's accounts and sessions are deleted by cascade.
  await prisma.user.deleteMany({ where: { email } });

  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      name: 'School Admin',
      email,
      emailVerified: true,
      accounts: {
        create: {
          accountId: id,
          providerId: 'credential',
          password: await bcrypt.hash(password, 10),
        },
      },
    },
  });
  console.log(`Admin: ${email}`);
}

async function seedFeeCategories() {
  const created = await Promise.all(
    feeCategories.map((data) => prisma.feeCategory.create({ data })),
  );
  return new Map(created.map((c) => [c.name, c]));
}

async function seedStudents() {
  const created = [];
  for (const [
    i,
    [firstName, lastName, className, section, guardianName, inactive],
  ] of students.entries()) {
    created.push(
      await prisma.student.create({
        data: {
          studentCode: `STU-${String(i + 1).padStart(4, '0')}`,
          firstName,
          lastName,
          className,
          section,
          guardianName,
          guardianPhone: `98410${String(10001 + i).padStart(5, '0')}`,
          email: `${firstName}.${lastName}@example.com`.toLowerCase(),
          address: 'Kathmandu',
          status: inactive ? StudentStatus.INACTIVE : StudentStatus.ACTIVE,
        },
      }),
    );
  }
  return created;
}

async function seedInvoices(
  studentRows: Awaited<ReturnType<typeof seedStudents>>,
  categories: Awaited<ReturnType<typeof seedFeeCategories>>,
) {
  let paymentCount = 0;

  for (const [i, plan] of invoices.entries()) {
    const items = plan.fees.map((name) => {
      const category = categories.get(name)!;
      return {
        feeCategoryId: category.id,
        description:
          name === 'Tuition' || name === 'Transport'
            ? `${name} - ${plan.issueDate.startsWith('2026-11') ? 'November' : 'December'}`
            : name,
        amount: category.defaultAmount,
      };
    });
    const total = items.reduce(
      (sum, item) => sum.plus(item.amount),
      new Decimal(0),
    );
    const payments = paymentsFor(plan.plan, total);
    const paid = payments.reduce(
      (sum, amount) => sum.plus(amount),
      new Decimal(0),
    );
    const createdAt = new Date(`${plan.issueDate}T04:00:00.000Z`);
    createdAt.setUTCMinutes(i); // keeps "newest first" in issue order

    await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-2026-${String(i + 1).padStart(4, '0')}`,
        studentId: studentRows[plan.student].id,
        issueDate: date(plan.issueDate),
        dueDate: date(addDays(plan.issueDate, 15)),
        totalAmount: total,
        paidAmount: paid,
        status: calculateInvoiceStatus(total, paid),
        createdAt,
        items: { create: items },
        payments: {
          create: payments.map((amount, n) => {
            const paidAt = addDays(plan.issueDate, 3 + n * 7);
            const method = methods[(i + n) % methods.length];
            paymentCount++;
            return {
              amount,
              method,
              paidAt: date(paidAt),
              reference:
                method === PaymentMethod.CASH
                  ? null
                  : `REF-${1000 + paymentCount}`,
              createdAt: new Date(`${paidAt}T05:00:00.000Z`),
            };
          }),
        },
      },
    });
  }
  return paymentCount;
}

async function main() {
  await clearTables();
  await seedAdmin();
  const categories = await seedFeeCategories();
  const studentRows = await seedStudents();
  const paymentCount = await seedInvoices(studentRows, categories);

  const byStatus = await prisma.invoice.groupBy({
    by: ['status'],
    _count: true,
  });
  console.log(
    `Seeded ${categories.size} fee categories, ${studentRows.length} students, ` +
      `${invoices.length} invoices and ${paymentCount} payments`,
  );
  console.log(
    'Invoices by status:',
    Object.fromEntries(byStatus.map((g) => [g.status, g._count])),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

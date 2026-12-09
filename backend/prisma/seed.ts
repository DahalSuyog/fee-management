import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const feeCategories = [
  { name: 'Tuition', description: 'Monthly tuition fee', defaultAmount: '5000.00' },
  { name: 'Admission', description: 'One-time admission fee', defaultAmount: '10000.00' },
  { name: 'Exam', description: 'Terminal examination fee', defaultAmount: '1500.00' },
  { name: 'Transport', description: 'School bus fee', defaultAmount: '2000.00' },
  { name: 'Library', description: 'Library and reading room fee', defaultAmount: '500.00' },
  { name: 'Sports', description: 'Sports and extracurricular fee', defaultAmount: '800.00' },
];

async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.admin.upsert({
    where: { email },
    update: { passwordHash },
    create: { name: 'School Admin', email, passwordHash },
  });
  console.log(`Seeded admin: ${email}`);
}

async function seedFeeCategories() {
  for (const category of feeCategories) {
    await prisma.feeCategory.upsert({
      where: { name: category.name },
      update: {},
      create: category,
    });
  }
  console.log(`Seeded ${feeCategories.length} fee categories`);
}

async function main() {
  await seedAdmin();
  await seedFeeCategories();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

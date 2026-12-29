import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { PDFDocument } from '@pdfme/pdf-lib';
import { InvoicesService } from '../src/invoices/invoices.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const searches = new Map([
  ['100', 'PDFT-000'],
  ['1000', 'PDFT-00'],
  ['10000', 'PDFT-0'],
  ['100000', 'PDFT-'],
]);

async function main() {
  const [size, mode, ...extra] = process.argv.slice(2);
  const search = searches.get(size);
  if (!search || (mode !== undefined && mode !== '--repeat') || extra.length) {
    throw new Error(
      'Usage: npm run benchmark:pdf -- 100|1000|10000|100000 [--repeat]',
    );
  }

  const prisma = new PrismaService(new ConfigService());
  const service = new InvoicesService(prisma);
  const results = [];
  try {
    await prisma.$connect();
    const runs = mode === '--repeat' ? 6 : 1;
    for (let i = 0; i < runs; i++) {
      console.log(`Run ${i + 1}/${runs} — ${size} invoices matching ${search}`);
      const result = await measure(service, search, Number(size));
      console.table(result);
      results.push(result);
    }
    if (runs > 1) {
      const warm = results.slice(1);
      console.log('Median of runs 2–6');
      console.table(
        Object.fromEntries(
          Object.keys(warm[0]).map((key) => [
            key,
            warm
              .map((row) => row[key as keyof typeof row])
              .sort((a, b) => a - b)[2],
          ]),
        ),
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

async function measure(
  service: InvoicesService,
  search: string,
  expected: number,
) {
  let fetched = 0;
  let prepared = 0;
  const cpu = process.cpuUsage();
  const start = performance.now();
  const pdf = await service.createReport(
    { format: 'pdf', search },
    {
      fetched(rows) {
        fetched = performance.now();
        if (rows !== expected) {
          throw new Error(
            `Expected ${expected} invoices matching ${search}, found ${rows}. Skipping PDF generation.`,
          );
        }
      },
      prepared() {
        prepared = performance.now();
      },
    },
  );
  const end = performance.now();
  const { user, system } = process.cpuUsage(cpu);
  // OS high-water mark includes synchronous work that a sampling timer can miss.
  const peak = process.resourceUsage().maxRSS;
  const pages = (await PDFDocument.load(pdf)).getPageCount();
  const round = (value: number) => Number(value.toFixed(2));
  return {
    databaseMs: round(fetched - start),
    preparationMs: round(prepared - fetched),
    pdfMs: round(end - prepared),
    totalMs: round(end - start),
    cpuMs: round((user + system) / 1000),
    processPeakMiB: round(peak / 1024),
    pdfBytes: pdf.length,
    pages,
  };
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message || error.name : error);
  process.exitCode = 1;
});

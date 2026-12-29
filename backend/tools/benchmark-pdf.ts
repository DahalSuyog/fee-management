import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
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
  const {
    positionals: [size, ...extra],
    values,
  } = parseArgs({
    allowPositionals: true,
    options: {
      repeat: { type: 'boolean' },
      save: { type: 'boolean' },
      'save-all': { type: 'boolean' },
    },
  });
  const search = searches.get(size);
  const saveAll = values['save-all'];
  if (!search || extra.length || (values.save && saveAll)) {
    throw new Error(
      'Usage: npm run benchmark:pdf -- 100|1000|10000|100000 [--repeat] [--save | --save-all]',
    );
  }

  const prisma = new PrismaService(new ConfigService());
  const service = new InvoicesService(prisma);
  const startedAt = new Date().toISOString();
  const runs = values.repeat ? 6 : 1;
  const results: Record<string, number>[] = [];
  let finalPdf: Buffer | undefined;
  try {
    await prisma.$connect();
    for (let i = 1; i <= runs; i++) {
      console.log(`Run ${i}/${runs} — ${size} invoices matching ${search}`);
      const { metrics, pdf } = await measure(service, search, Number(size));
      console.table(metrics);
      results.push(metrics);
      if (saveAll && i === runs) finalPdf = pdf;
    }
  } finally {
    await prisma.$disconnect();
  }

  let warmMedian;
  if (values.repeat) {
    const warm = results.slice(1);
    warmMedian = Object.fromEntries(
      Object.keys(warm[0]).map((key) => [
        key,
        warm.map((row) => row[key]).sort((a, b) => a - b)[2],
      ]),
    );
    console.log('Median of runs 2–6');
    console.table(warmMedian);
  }

  if (values.save || saveAll) {
    const id = `${size}-${startedAt.replaceAll(':', '-')}`;
    const pdfFile = finalPdf ? `invoices-${id}.pdf` : undefined;
    const report = {
      startedAt,
      invoiceCount: Number(size),
      search,
      runs: results,
      warmMedian,
      pdf: pdfFile ? { file: pdfFile, run: runs } : undefined,
    };
    if (finalPdf && pdfFile) await saveFile('pdfs', pdfFile, finalPdf);
    await saveFile(
      'reports',
      `benchmark-${id}.json`,
      JSON.stringify(report, null, 2) + '\n',
    );
  }
}

async function saveFile(folder: string, name: string, data: string | Buffer) {
  const dir = join(import.meta.dirname, '..', 'benchmark-output', folder);
  await mkdir(dir, { recursive: true });
  const path = join(dir, name);
  await writeFile(path, data, { flag: 'wx' });
  console.log(`Saved ${path}`);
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
  const metrics = {
    databaseMs: round(fetched - start),
    preparationMs: round(prepared - fetched),
    pdfMs: round(end - prepared),
    totalMs: round(end - start),
    cpuMs: round((user + system) / 1000),
    processPeakMiB: round(peak / 1024),
    pdfBytes: pdf.length,
    pages,
  };
  return { metrics, pdf };
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message || error.name : error);
  process.exitCode = 1;
});

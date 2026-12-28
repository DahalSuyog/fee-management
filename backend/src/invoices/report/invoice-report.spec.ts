import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import * as XLSX from 'xlsx';
import { InvoiceStatus, Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { InvoicesController } from '../invoices.controller.js';
import { InvoicesService } from '../invoices.service.js';
import { createInvoiceReport, type ReportInvoice } from './invoice-report.js';
import { buildInvoicePdf, withFonts } from './invoice-report.pdf.js';
import { buildInvoiceXlsx } from './invoice-report.xlsx.js';

const student = {
  studentCode: 'STU-0001',
  firstName: 'Asha',
  lastName: 'Rai',
  className: 'Grade 5',
  section: 'A',
};

function makeInvoice(overrides: Partial<ReportInvoice> = {}): ReportInvoice {
  return {
    invoiceNumber: 'INV-2026-0001',
    issueDate: new Date('2026-12-01T00:00:00.000Z'),
    dueDate: new Date('2026-12-31T00:00:00.000Z'),
    totalAmount: '6500.50',
    paidAmount: '2000.00',
    balance: '4500.50',
    status: InvoiceStatus.PARTIAL,
    student,
    ...overrides,
  };
}

describe('invoice report', () => {
  describe('createInvoiceReport', () => {
    it('adds the totals without floating-point error', () => {
      const report = createInvoiceReport(
        [
          makeInvoice({ totalAmount: '0.10', paidAmount: '0.00' }),
          makeInvoice({ totalAmount: '0.20', paidAmount: '0.10' }),
        ],
        {},
      );
      expect(report.totals.invoiced).toBe('0.30');
      expect(report.totals.paid).toBe('0.10');
    });

    it('has zero totals when nothing matches', () => {
      const { totals } = createInvoiceReport([], {});
      expect(totals).toEqual({
        invoiced: '0.00',
        paid: '0.00',
        balance: '0.00',
      });
    });
  });

  describe('buildInvoiceXlsx', () => {
    const read = (invoices: ReportInvoice[]) =>
      XLSX.read(
        buildInvoiceXlsx(
          createInvoiceReport(invoices, { status: InvoiceStatus.PARTIAL }),
        ),
        { cellNF: true },
      );

    it('writes one row per invoice, with real numbers and dates', () => {
      const sheet = read([makeInvoice()]).Sheets['Invoices'];

      expect(XLSX.utils.sheet_to_json(sheet, { raw: false })).toEqual([
        {
          Invoice: 'INV-2026-0001',
          'Student code': 'STU-0001',
          Student: 'Asha Rai',
          Class: 'Grade 5',
          Section: 'A',
          Issued: '2026-12-01',
          Due: '2026-12-31',
          'Total (Rs.)': '6,500.50',
          'Paid (Rs.)': '2,000.00',
          'Balance (Rs.)': '4,500.50',
          Status: 'Partial',
        },
      ]);
      expect(sheet['H2']).toMatchObject({ t: 'n', v: 6500.5 });
      // A whole number of days: a fraction would mean a time zone shift.
      expect(sheet['F2']).toMatchObject({ t: 'n', v: 46357 });
    });

    it('keeps text that looks like a formula as text', () => {
      const sheet = read([
        makeInvoice({ student: { ...student, firstName: '=1+1' } }),
      ]).Sheets['Invoices'];
      expect(sheet['C2']).toMatchObject({ t: 's', v: '=1+1 Rai' });
      expect(sheet['C2'].f).toBeUndefined();
    });

    it('puts the filters and totals on the Summary sheet', () => {
      const sheet = read([makeInvoice(), makeInvoice()]).Sheets['Summary'];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      expect(rows).toContainEqual(['Status filter', 'Partial']);
      expect(rows).toContainEqual(['Invoices', 2]);
      expect(rows).toContainEqual(['Balance (Rs.)', 9001]);
    });
  });

  it.each([0, 1, 100])('builds a PDF with %i invoices', async (count) => {
    const invoices = Array.from({ length: count }, () => makeInvoice());
    const pdf = await buildInvoicePdf(createInvoiceReport(invoices, {}));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });

  describe('Nepali text in the PDF', () => {
    it('uses the Nepali font only for the Nepali parts', () => {
      expect(withFonts('आशा Rai (STU-0001)')).toEqual([
        { text: 'आशा', font: 'NotoSansDevanagari' },
        { text: ' Rai (STU-0001)' },
      ]);
      expect(withFonts('Asha Rai')).toEqual([{ text: 'Asha Rai' }]);
    });

    it('keeps a word with an invisible joiner in one piece', () => {
      expect(withFonts('र्\u200Dयाल')).toHaveLength(1);
    });

    it.each([
      ['a name', { student: { ...student, firstName: 'आशा' } }, {}],
      ['a class', { student: { ...student, className: 'कक्षा ५' } }, {}],
      ['the search filter', {}, { search: 'आशा' }],
    ])('embeds the Nepali font for %s', async (_, invoice, filters) => {
      const build = (value: Partial<ReportInvoice>, search = {}) =>
        buildInvoicePdf(createInvoiceReport([makeInvoice(value)], search));

      expect(
        (await build(invoice, filters)).includes('NotoSansDevanagari'),
      ).toBe(true);
      expect((await build({})).includes('NotoSansDevanagari')).toBe(false);
    });
  });

  describe('GET /invoices/report', () => {
    let app: INestApplication<App>;
    const findMany = vi.fn();

    beforeAll(async () => {
      const module = await Test.createTestingModule({
        controllers: [InvoicesController],
        providers: [
          InvoicesService,
          { provide: PrismaService, useValue: { invoice: { findMany } } },
        ],
      }).compile();
      app = module.createNestApplication();
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
        }),
      );
      await app.init();
    });

    beforeEach(() => {
      findMany.mockReset().mockResolvedValue([
        {
          ...makeInvoice(),
          totalAmount: new Prisma.Decimal('6500.50'),
          paidAmount: new Prisma.Decimal('2000'),
        },
      ]);
    });

    afterAll(() => app.close());

    it.each([
      [
        'xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'PK',
      ],
      ['pdf', 'application/pdf', '%PDF'],
    ])('downloads a %s file', async (format, type, signature) => {
      const response = await request(app.getHttpServer())
        .get('/invoices/report')
        .query({ format })
        .responseType('blob')
        .expect(200)
        .expect('Content-Type', type)
        .expect(
          'Content-Disposition',
          `attachment; filename="invoices.${format}"`,
        );
      const body = response.body as Buffer;
      expect(body.subarray(0, signature.length).toString()).toBe(signature);
    });

    it('applies the filters and loads every match, not one page', async () => {
      await request(app.getHttpServer())
        .get('/invoices/report?format=xlsx&status=PARTIAL&search=asha')
        .expect(200);

      const args = findMany.mock.calls[0][0] as Prisma.InvoiceFindManyArgs;
      expect(args.where).toMatchObject({ status: 'PARTIAL' });
      expect(args.where?.AND).toHaveLength(1);
      expect(args).not.toHaveProperty('take');
      expect(args).not.toHaveProperty('skip');
    });

    it.each([
      '',
      '?format=csv',
      '?format=pdf&status=LATE',
      '?format=pdf&page=2',
    ])('rejects invalid parameters: "%s"', async (query) => {
      await request(app.getHttpServer())
        .get(`/invoices/report${query}`)
        .expect(400);
      expect(findMany).not.toHaveBeenCalled();
    });
  });
});

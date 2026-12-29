import type { ReportData } from '../../src/common/reports/fill-template.js';
import { InvoiceStatus } from '../../src/generated/prisma/enums.js';
import { invoicePdfData } from '../../src/invoices/report/invoice-report.pdf.js';
import { createInvoiceReport } from '../../src/invoices/report/invoice-report.js';

const STUDENTS = [
  { studentCode: 'STU-0001', firstName: 'Asha', lastName: 'Rai' },
  { studentCode: 'STU-0002', firstName: 'राम', lastName: 'श्रेष्ठ' },
];

/**
 * The reports the designer can open: the name of the layout file in
 * assets/reports, and sample data with the given number of rows.
 */
export const SAMPLES: Record<string, (rows: number) => ReportData> = {
  'invoice-report': (rows) =>
    invoicePdfData(
      createInvoiceReport(
        Array.from({ length: rows }, (_, index) => ({
          invoiceNumber: `INV-2026-${String(index + 1).padStart(4, '0')}`,
          issueDate: new Date('2026-12-01'),
          dueDate: new Date('2026-12-31'),
          totalAmount: '6500.50',
          paidAmount: '2000.00',
          balance: '4500.50',
          status: InvoiceStatus.PARTIAL,
          student: {
            ...STUDENTS[index % STUDENTS.length],
            className: 'Grade 5',
            section: 'A',
          },
        })),
        {},
      ),
    ),
};

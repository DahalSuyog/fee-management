// Optional visual fixtures. No database required.
import { createInvoiceReport } from '../../dist/invoices/report/invoice-report.js';
import { buildInvoicePdf } from '../../dist/invoices/report/invoice-report.pdf.js';
import { save } from './artifacts.mjs';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const invoice = {
  invoiceNumber: 'INV-001',
  issueDate: new Date('2026-01-01'),
  dueDate: new Date('2026-02-01'),
  totalAmount: '5432.10',
  paidAmount: '1234.00',
  balance: '4198.10',
  status: 'PARTIAL',
  student: {
    studentCode: 'TEST-1',
    firstName: 'राम <Asha> & "Sita"',
    lastName: 'Long surname '.repeat(7),
    className: 'Grade 7',
    section: 'B',
  },
};
const id = randomUUID();
for (const engine of ['pdfme', 'gotenberg']) {
  process.env.PDF_ENGINE = engine;
  for (const rows of [[], [invoice]]) {
    const report = createInvoiceReport(rows, {
      status: 'PARTIAL',
      search: '<tag> & "Rai"',
    });
    const pdf = await buildInvoicePdf(report);
    save('pdfs', id + '-' + engine + '-' + rows.length + '.pdf', pdf);
    const text = execFileSync('pdftotext', ['-layout', '-', '-'], {
      input: pdf,
      encoding: 'utf8',
    });
    console.log(text.trim());
  }
}

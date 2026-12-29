import { execFileSync } from 'node:child_process';
import { invoicePdfData } from '../../dist/invoices/report/invoice-report.pdf.js';
const compact = (s) => s.normalize().replace(/\s+/g, '');
export function validate(pdf, report) {
  const text = execFileSync('pdftotext', ['-layout', '-', '-'], {
    input: pdf,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: 30000,
  });
  const pages = text.trim().split('\f');
  const { fields: f, rows } = invoicePdfData(report);
  const all = compact(text);
  const ids = text.match(/PDFT-\d{5}/g) ?? [];
  const lines = text.split('\n').filter((s) => /PDFT-\d{5}/.test(s));
  const errors = [];
  if (
    ids.length !== rows.invoices.length ||
    ids.some((id, i) => id !== rows.invoices[i].invoiceNumber)
  )
    errors.push('invoice count/order');
  let moneyErrors = 0,
    textErrors = 0;
  rows.invoices.forEach((r, i) => {
    const line = compact(lines[i] ?? '');
    if (
      !line.endsWith(
        compact(
          r.issueDate + r.dueDate + r.total + r.paid + r.balance + r.status,
        ),
      )
    )
      moneyErrors++;
    if (
      !line.includes(
        compact(
          r.invoiceNumber +
            r.studentName +
            ' (' +
            r.studentCode +
            ')' +
            r.class,
        ),
      )
    )
      textErrors++;
  });
  if (moneyErrors) errors.push('dates/money/status: ' + moneyErrors);
  if (textErrors) errors.push('student/class: ' + textErrors);
  if (
    !all.includes(
      compact(
        'Total (' +
          f.invoiceCount +
          ')' +
          f.totalInvoiced +
          f.totalPaid +
          f.totalBalance,
      ),
    )
  )
    errors.push('totals');
  if (!all.includes(compact('Generated ' + f.generatedAt)))
    errors.push('generation time');
  if (
    !all.includes(
      compact('Status: ' + f.statusFilter + ' | Search: ' + f.searchFilter),
    )
  )
    errors.push('filters');
  if (
    pages.some(
      (p, i) =>
        !compact(p).includes('Page' + (i + 1) + 'of' + pages.length) ||
        (/PDFT-\d{5}/.test(p) &&
          !compact(p).includes('InvoiceStudentClassIssuedDue')),
    )
  )
    errors.push('headings/footer');
  return {
    pages: pages.length,
    pdfBytes: pdf.length,
    pdfKB: pdf.length / 1000,
    rows: ids.length,
    errors,
  };
}

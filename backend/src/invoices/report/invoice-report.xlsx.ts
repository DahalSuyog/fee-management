import * as XLSX from 'xlsx';
import {
  formatDateTime,
  type InvoiceReport,
  STATUS_LABELS,
} from './invoice-report.js';

const MONEY_FORMAT = '#,##0.00';
const DATE_FORMAT = 'yyyy-mm-dd';

// Excel needs real numbers to sort and sum. This is the only place money
// becomes a JS number, and nothing is calculated with it here.
const money = (value: string): XLSX.CellObject => ({
  t: 'n',
  v: Number(value),
  z: MONEY_FORMAT,
});

const COLUMNS = [
  { header: 'Invoice', width: 15 },
  { header: 'Student code', width: 13 },
  { header: 'Student', width: 26 },
  { header: 'Class', width: 11 },
  { header: 'Section', width: 9 },
  { header: 'Issued', width: 12 },
  { header: 'Due', width: 12 },
  { header: 'Total (Rs.)', width: 14 },
  { header: 'Paid (Rs.)', width: 14 },
  { header: 'Balance (Rs.)', width: 14 },
  { header: 'Status', width: 10 },
];

/**
 * Two sheets: "Invoices" is a plain table (header in row 1, no total row) so
 * it can be sorted, filtered and pivoted. The totals are on "Summary".
 */
export function buildInvoiceXlsx(report: InvoiceReport): Buffer {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, invoicesSheet(report), 'Invoices');
  XLSX.utils.book_append_sheet(workbook, summarySheet(report), 'Summary');
  return XLSX.write(workbook, {
    type: 'buffer',
    bookType: 'xlsx',
    compression: true,
  }) as Buffer;
}

function invoicesSheet({ invoices }: InvoiceReport): XLSX.WorkSheet {
  const rows = invoices.map((invoice) => [
    invoice.invoiceNumber,
    invoice.student.studentCode,
    `${invoice.student.firstName} ${invoice.student.lastName}`,
    invoice.student.className,
    invoice.student.section ?? '',
    invoice.issueDate,
    invoice.dueDate,
    money(invoice.totalAmount),
    money(invoice.paidAmount),
    money(invoice.balance),
    STATUS_LABELS[invoice.status],
  ]);

  const sheet = XLSX.utils.aoa_to_sheet(
    [COLUMNS.map((column) => column.header), ...rows],
    // UTC: the dates are midnight UTC. In local time they could shift a day.
    { UTC: true, dateNF: DATE_FORMAT },
  );
  sheet['!cols'] = COLUMNS.map((column) => ({ wch: column.width }));
  sheet['!autofilter'] = { ref: sheet['!ref']! };
  return sheet;
}

function summarySheet(report: InvoiceReport): XLSX.WorkSheet {
  const sheet = XLSX.utils.aoa_to_sheet([
    ['Invoice report'],
    ['Generated', formatDateTime(report.generatedAt)],
    ['Status filter', report.filters.status],
    ['Search filter', report.filters.search],
    [],
    ['Invoices', report.invoices.length],
    ['Total invoiced (Rs.)', money(report.totals.invoiced)],
    ['Total paid (Rs.)', money(report.totals.paid)],
    ['Balance (Rs.)', money(report.totals.balance)],
  ]);
  sheet['!cols'] = [{ wch: 22 }, { wch: 24 }];
  return sheet;
}

import {
  convert,
  pdfEngine,
  type Phases,
} from '../../common/reports/pdf-engine.js';
import type { ReportData } from '../../common/reports/fill-template.js';
import {
  loadTemplate,
  renderReport,
} from '../../common/reports/render-report.js';
import {
  formatDate,
  formatDateTime,
  type InvoiceReport,
  STATUS_LABELS,
} from './invoice-report.js';

/** "1500.00" -> "1,500.00", on the string so no float is involved. */
const groupThousands = (value: string) =>
  value.replace(/\B(?=(\d{3})+\.)/g, ',');

/**
 * The layout is assets/reports/invoice-report.json. Edit it with
 * `npm run designer`, not by hand.
 */
export async function buildInvoicePdf(
  report: InvoiceReport,
  metrics: Phases = {},
): Promise<Buffer> {
  const start = performance.now();
  const data = invoicePdfData(report);
  const formatted = performance.now();
  metrics.formatMs = formatted - start;
  if (pdfEngine() === 'gotenberg') return convert(data, metrics);
  const layout = await loadTemplate('invoice-report');
  metrics.templateMs = performance.now() - formatted;
  return renderReport(layout, data, metrics);
}

/** Every placeholder the layout can use. Add one here to use it in the designer. */
export function invoicePdfData(report: InvoiceReport): ReportData {
  const { invoices, totals, filters } = report;
  return {
    fields: {
      generatedAt: formatDateTime(report.generatedAt),
      statusFilter: filters.status,
      searchFilter: filters.search,
      invoiceCount: `${invoices.length} ${invoices.length === 1 ? 'invoice' : 'invoices'}`,
      totalInvoiced: groupThousands(totals.invoiced),
      totalPaid: groupThousands(totals.paid),
      totalBalance: groupThousands(totals.balance),
    },
    rows: {
      invoices: invoices.map(({ student, ...invoice }) => ({
        invoiceNumber: invoice.invoiceNumber,
        studentName: `${student.firstName} ${student.lastName}`,
        studentCode: student.studentCode,
        class: student.section
          ? `${student.className} (${student.section})`
          : student.className,
        issueDate: formatDate(invoice.issueDate),
        dueDate: formatDate(invoice.dueDate),
        total: groupThousands(invoice.totalAmount),
        paid: groupThousands(invoice.paidAmount),
        balance: groupThousands(invoice.balance),
        status: STATUS_LABELS[invoice.status],
      })),
    },
  };
}

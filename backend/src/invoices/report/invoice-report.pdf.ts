import { createRequire } from 'node:module';
import { dirname, join, sep } from 'node:path';
import pdfmake from 'pdfmake';
import type { TableCell, TDocumentDefinitions } from 'pdfmake/interfaces.js';
import {
  formatDate,
  formatDateTime,
  type InvoiceReport,
  STATUS_LABELS,
} from './invoice-report.js';

const FONT_DIR = join(
  dirname(createRequire(import.meta.url).resolve('pdfmake/package.json')),
  'fonts',
  'Roboto',
);

pdfmake.setFonts({
  Roboto: {
    normal: join(FONT_DIR, 'Roboto-Regular.ttf'),
    bold: join(FONT_DIR, 'Roboto-Medium.ttf'),
  },
});
// A report only needs the bundled fonts: no downloads, no other local files.
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy((path) => path.startsWith(FONT_DIR + sep));

const HEADER_FILL = '#4f46e5';
const STRIPE_FILL = '#f8fafc';
const LINE_COLOR = '#cbd5e1';
const MUTED = '#64748b';

/** "1500.00" -> "1,500.00", on the string so no float is involved. */
const groupThousands = (value: string) =>
  value.replace(/\B(?=(\d{3})+\.)/g, ',');

const right = (text: string): TableCell => ({ text, alignment: 'right' });

export function buildInvoicePdf(report: InvoiceReport): Promise<Buffer> {
  return pdfmake.createPdf(invoicePdfDefinition(report)).getBuffer();
}

function invoicePdfDefinition(report: InvoiceReport): TDocumentDefinitions {
  const { invoices, totals, filters } = report;
  const lastRow = invoices.length + 1;

  const header = [
    'Invoice',
    'Student',
    'Class',
    'Issued',
    'Due',
    right('Total (Rs.)'),
    right('Paid (Rs.)'),
    right('Balance (Rs.)'),
    'Status',
  ].map((cell) => ({
    ...(typeof cell === 'string' ? { text: cell } : (cell as object)),
    bold: true,
    color: 'white',
  })) as TableCell[];

  const rows = invoices.map((invoice): TableCell[] => {
    const { student } = invoice;
    return [
      invoice.invoiceNumber,
      `${student.firstName} ${student.lastName} (${student.studentCode})`,
      student.section
        ? `${student.className} (${student.section})`
        : student.className,
      formatDate(invoice.issueDate),
      formatDate(invoice.dueDate),
      right(groupThousands(invoice.totalAmount)),
      right(groupThousands(invoice.paidAmount)),
      right(groupThousands(invoice.balance)),
      STATUS_LABELS[invoice.status],
    ];
  });

  const count = `${invoices.length} ${invoices.length === 1 ? 'invoice' : 'invoices'}`;
  const totalRow: TableCell[] = [
    { text: `Total (${count})`, colSpan: 5, bold: true },
    ...Array.from({ length: 4 }, () => ''),
    ...[totals.invoiced, totals.paid, totals.balance].map((value) => ({
      text: groupThousands(value),
      alignment: 'right' as const,
      bold: true,
    })),
    '',
  ];

  return {
    info: { title: 'Invoice report' },
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [32, 32, 32, 44],
    defaultStyle: { font: 'Roboto', fontSize: 9 },
    content: [
      { text: 'Invoice report', fontSize: 16, bold: true },
      {
        text: `Generated ${formatDateTime(report.generatedAt)}   |   Status: ${filters.status}   |   Search: ${filters.search}`,
        color: MUTED,
        margin: [0, 4, 0, 12],
      },
      {
        table: {
          headerRows: 1,
          dontBreakRows: true,
          widths: [70, '*', 75, 55, 55, 70, 70, 70, 40],
          body: [header, ...rows, totalRow],
        },
        layout: {
          fillColor: (row) => {
            if (row === 0) return HEADER_FILL;
            return row !== lastRow && row % 2 === 0 ? STRIPE_FILL : null;
          },
          hLineWidth: (line) => (line === lastRow ? 1 : 0.5),
          vLineWidth: () => 0,
          hLineColor: () => LINE_COLOR,
          paddingTop: () => 4,
          paddingBottom: () => 4,
        },
      },
    ],
    footer: (page, pageCount) => ({
      text: `Page ${page} of ${pageCount}`,
      alignment: 'right',
      color: MUTED,
      fontSize: 8,
      margin: [32, 12, 32, 0],
    }),
  };
}

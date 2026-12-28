import { sumMoney, toMoney } from '../../common/utils/money.js';
import { InvoiceStatus } from '../../generated/prisma/client.js';

/** An invoice as InvoicesService returns it: money is a 2-decimal string. */
export interface ReportInvoice {
  invoiceNumber: string;
  issueDate: Date;
  dueDate: Date;
  totalAmount: string;
  paidAmount: string;
  balance: string;
  status: InvoiceStatus;
  student: {
    studentCode: string;
    firstName: string;
    lastName: string;
    className: string;
    section: string | null;
  };
}

export interface ReportFilters {
  status?: InvoiceStatus;
  search?: string;
}

/** Everything the Excel and PDF builders need, so both show the same data. */
export interface InvoiceReport {
  generatedAt: Date;
  filters: { status: string; search: string };
  invoices: ReportInvoice[];
  totals: { invoiced: string; paid: string; balance: string };
}

export const STATUS_LABELS: Record<InvoiceStatus, string> = {
  UNPAID: 'Unpaid',
  PARTIAL: 'Partial',
  PAID: 'Paid',
};

export function createInvoiceReport(
  invoices: ReportInvoice[],
  filters: ReportFilters,
  generatedAt = new Date(),
): InvoiceReport {
  const total = (key: 'totalAmount' | 'paidAmount' | 'balance') =>
    toMoney(sumMoney(invoices.map((invoice) => invoice[key])));

  return {
    generatedAt,
    filters: {
      status: filters.status ? STATUS_LABELS[filters.status] : 'All',
      search: filters.search || 'None',
    },
    invoices,
    totals: {
      invoiced: total('totalAmount'),
      paid: total('paidAmount'),
      balance: total('balance'),
    },
  };
}

/** The calendar date of a DATE column, which Prisma returns as midnight UTC. */
export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** A moment in the server's time zone, as "2026-12-28 14:05". */
export function formatDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  const time = [date.getHours(), date.getMinutes()];
  return `${day.map(pad).join('-')} ${time.map(pad).join(':')}`;
}

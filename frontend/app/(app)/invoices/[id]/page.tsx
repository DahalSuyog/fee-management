"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PaymentForm } from "@/components/invoices/payment-form";
import { PageHeader } from "@/components/layout/page-header";
import { PaymentsTable } from "@/components/payments-table";
import { StatusBadge } from "@/components/status-badge";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { Table, Td, Th } from "@/components/ui/table";
import { api } from "@/lib/api";
import { notifyDataChanged } from "@/lib/data-events";
import { formatDate, formatMoney, fullName } from "@/lib/format";
import type {
  InvoiceDetail,
  PaymentInput,
  RecordPaymentResponse,
} from "@/lib/types";
import { useApiData } from "@/lib/use-api";

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    data: invoice,
    error,
    reload,
  } = useApiData<InvoiceDetail>(`/invoices/${id}`);

  if (error && !invoice) return <ErrorState message={error} onRetry={reload} />;
  if (!invoice) return <LoadingState label="Loading invoice..." />;

  async function recordPayment(input: PaymentInput) {
    await api<RecordPaymentResponse>(`/invoices/${id}/payments`, {
      method: "POST",
      body: input,
    });
    // Refetches this invoice, and the dashboard and lists in any open tab.
    notifyDataChanged();
  }

  const totals = [
    ["Total", invoice.totalAmount, "text-slate-900"],
    ["Paid", invoice.paidAmount, "text-green-700"],
    ["Balance", invoice.balance, "text-red-600"],
  ];

  return (
    <>
      <PageHeader
        title={invoice.invoiceNumber}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={invoice.status} />
            <span>
              Issued {formatDate(invoice.issueDate)} · Due{" "}
              {formatDate(invoice.dueDate)}
            </span>
          </span>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Student">
            <div className="flex items-center justify-between px-5 py-4 text-sm">
              <div>
                <Link
                  href={`/students/${invoice.student.id}`}
                  className="font-medium text-indigo-600 hover:underline"
                >
                  {fullName(invoice.student)}
                </Link>
                <p className="text-slate-500">
                  {invoice.student.studentCode} · {invoice.student.className}
                  {invoice.student.section
                    ? ` (${invoice.student.section})`
                    : ""}
                </p>
              </div>
            </div>
            {invoice.notes && (
              <p className="border-t border-slate-100 px-5 py-3 text-sm text-slate-600">
                {invoice.notes}
              </p>
            )}
          </Card>

          <Card title="Items">
            <Table>
              <thead>
                <tr>
                  <Th>Description</Th>
                  <Th>Category</Th>
                  <Th className="text-right">Amount</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.map((item) => (
                  <tr key={item.id}>
                    <Td>{item.description}</Td>
                    <Td className="text-slate-500">
                      {item.feeCategory?.name ?? "-"}
                    </Td>
                    <Td className="text-right">{formatMoney(item.amount)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <dl className="space-y-1 border-t border-slate-200 px-5 py-4 text-sm">
              {totals.map(([label, value, color]) => (
                <div key={label} className="flex justify-between">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className={`font-semibold ${color}`}>
                    {formatMoney(value)}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card title="Payment history">
            {invoice.payments.length === 0 ? (
              <EmptyState
                title="No payments recorded yet"
                description="Use the form to record the first payment."
              />
            ) : (
              <PaymentsTable payments={invoice.payments} />
            )}
          </Card>
        </div>

        <div>
          {invoice.status === "PAID" ? (
            <Card title="Record payment">
              <p className="px-5 py-6 text-sm text-green-700">
                This invoice is fully paid.
              </p>
            </Card>
          ) : (
            <Card title="Record payment">
              <PaymentForm balance={invoice.balance} onSubmit={recordPayment} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

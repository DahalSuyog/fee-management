import Link from "next/link";
import { Table, Td, Th } from "@/components/ui/table";
import { formatDate, formatMoney, fullName, humanize } from "@/lib/format";
import type { Payment } from "@/lib/types";

interface PaymentsTableProps {
  payments: Payment[];
  /** Show the invoice (and student, when known) each payment belongs to. */
  showInvoice?: boolean;
}

export function PaymentsTable({ payments, showInvoice }: PaymentsTableProps) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Date</Th>
          {showInvoice && <Th>Invoice</Th>}
          {showInvoice && payments.some((p) => p.invoice?.student) && (
            <Th>Student</Th>
          )}
          <Th>Method</Th>
          <Th>Reference</Th>
          <Th className="text-right">Amount</Th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {payments.map((payment) => (
          <tr key={payment.id}>
            <Td>{formatDate(payment.paidAt)}</Td>
            {showInvoice && (
              <Td>
                {payment.invoice ? (
                  <Link
                    href={`/invoices/${payment.invoice.id}`}
                    className="font-medium text-indigo-600 hover:underline"
                  >
                    {payment.invoice.invoiceNumber}
                  </Link>
                ) : (
                  "-"
                )}
              </Td>
            )}
            {showInvoice && payments.some((p) => p.invoice?.student) && (
              <Td>
                {payment.invoice?.student
                  ? fullName(payment.invoice.student)
                  : "-"}
              </Td>
            )}
            <Td>{humanize(payment.method)}</Td>
            <Td>{payment.reference ?? "-"}</Td>
            <Td className="text-right font-medium">
              {formatMoney(payment.amount)}
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

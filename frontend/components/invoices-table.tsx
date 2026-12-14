import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { Table, Td, Th } from "@/components/ui/table";
import { formatDate, formatMoney, fullName } from "@/lib/format";
import type { Invoice } from "@/lib/types";

interface InvoicesTableProps {
  invoices: Invoice[];
  showStudent?: boolean;
}

export function InvoicesTable({ invoices, showStudent }: InvoicesTableProps) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Invoice</Th>
          {showStudent && <Th>Student</Th>}
          <Th>Issued</Th>
          <Th>Due</Th>
          <Th className="text-right">Total</Th>
          <Th className="text-right">Paid</Th>
          <Th className="text-right">Balance</Th>
          <Th>Status</Th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {invoices.map((invoice) => (
          <tr key={invoice.id} className="hover:bg-slate-50">
            <Td>
              <Link
                href={`/invoices/${invoice.id}`}
                className="font-medium text-indigo-600 hover:underline"
              >
                {invoice.invoiceNumber}
              </Link>
            </Td>
            {showStudent && (
              <Td>
                {invoice.student ? (
                  <Link
                    href={`/students/${invoice.student.id}`}
                    className="hover:underline"
                  >
                    {fullName(invoice.student)}
                    <span className="ml-1 text-xs text-slate-400">
                      {invoice.student.studentCode}
                    </span>
                  </Link>
                ) : (
                  "-"
                )}
              </Td>
            )}
            <Td>{formatDate(invoice.issueDate)}</Td>
            <Td>{formatDate(invoice.dueDate)}</Td>
            <Td className="text-right">{formatMoney(invoice.totalAmount)}</Td>
            <Td className="text-right">{formatMoney(invoice.paidAmount)}</Td>
            <Td className="text-right font-medium">
              {formatMoney(invoice.balance)}
            </Td>
            <Td>
              <StatusBadge status={invoice.status} />
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

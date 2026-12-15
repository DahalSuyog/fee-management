"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { InvoicesTable } from "@/components/invoices-table";
import { PageHeader } from "@/components/layout/page-header";
import { PaymentsTable } from "@/components/payments-table";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { api } from "@/lib/api";
import { notifyDataChanged } from "@/lib/data-events";
import { formatMoney, fullName } from "@/lib/format";
import type { Invoice, Payment, StudentDetail } from "@/lib/types";
import { useApiData } from "@/lib/use-api";

export default function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const {
    data: student,
    error,
    reload,
  } = useApiData<StudentDetail>(`/students/${id}`);
  const { data: invoices } = useApiData<Invoice[]>(`/students/${id}/invoices`);
  const { data: payments } = useApiData<Payment[]>(`/students/${id}/payments`);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!student) return <LoadingState label="Loading student..." />;

  async function handleDelete() {
    if (!window.confirm("Delete this student? This cannot be undone.")) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await api(`/students/${id}`, { method: "DELETE" });
      notifyDataChanged();
      router.push("/students");
    } catch (err) {
      // 409 when the student has invoices: the API suggests INACTIVE instead.
      setDeleteError(err instanceof Error ? err.message : "Delete failed");
      setDeleting(false);
    }
  }

  const summary = student.invoiceSummary;
  const details: [string, string][] = [
    [
      "Class",
      `${student.className}${student.section ? ` (${student.section})` : ""}`,
    ],
    ["Guardian", student.guardianName],
    ["Guardian phone", student.guardianPhone],
    ["Email", student.email ?? "-"],
    ["Address", student.address ?? "-"],
  ];

  return (
    <>
      <PageHeader
        title={fullName(student)}
        description={
          <span className="flex items-center gap-2">
            <span className="font-mono">{student.studentCode}</span>
            <StatusBadge status={student.status} />
          </span>
        }
        actions={
          <>
            <Link
              href={`/students/${id}/edit`}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Edit
            </Link>
            <Button variant="danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </>
        }
      />

      {deleteError && (
        <p
          role="alert"
          className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {deleteError}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Details">
          <dl className="divide-y divide-slate-100 text-sm">
            {details.map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between gap-4 px-5 py-2.5"
              >
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right text-slate-800">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-2 lg:content-start">
          {[
            ["Total invoiced", summary.totalInvoiced, "text-slate-900"],
            ["Total paid", summary.totalPaid, "text-green-700"],
            ["Balance", summary.balance, "text-red-600"],
          ].map(([label, value, color]) => (
            <div
              key={label}
              className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-sm text-slate-500">{label}</p>
              <p className={`mt-1 text-xl font-semibold ${color}`}>
                {formatMoney(value)}
              </p>
            </div>
          ))}
        </div>
      </div>

      <Card
        title={`Invoices (${summary.invoiceCount})`}
        className="mt-6"
        actions={
          student.status === "ACTIVE" && (
            <Link
              href={`/invoices/new?studentId=${id}`}
              className="text-sm font-medium text-indigo-600 hover:underline"
            >
              New invoice
            </Link>
          )
        }
      >
        {!invoices ? (
          <LoadingState label="Loading invoices..." />
        ) : invoices.length > 0 ? (
          <InvoicesTable invoices={invoices} />
        ) : (
          <EmptyState title="No invoices yet" />
        )}
      </Card>

      <Card title="Payments" className="mt-6">
        {!payments ? (
          <LoadingState label="Loading payments..." />
        ) : payments.length > 0 ? (
          <PaymentsTable payments={payments} showInvoice />
        ) : (
          <EmptyState title="No payments yet" />
        )}
      </Card>
    </>
  );
}

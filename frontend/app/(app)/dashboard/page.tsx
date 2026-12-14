"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { PaymentsTable } from "@/components/payments-table";
import { StatusBadge } from "@/components/status-badge";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { INVOICE_STATUSES, type DashboardStats } from "@/lib/types";

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<DashboardStats>("/dashboard/stats")
      .then(setStats)
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!stats) return <p className="text-sm text-slate-500">Loading...</p>;

  const cards = [
    {
      label: "Total students",
      value: String(stats.totalStudents),
      hint: `${stats.activeStudents} active`,
    },
    { label: "Total invoiced", value: formatMoney(stats.totalInvoiced) },
    { label: "Total collected", value: formatMoney(stats.totalCollected) },
    {
      label: "Outstanding balance",
      value: formatMoney(stats.totalOutstanding),
      accent: "text-red-600",
    },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Overview of fees and payments"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{card.label}</p>
            <p
              className={`mt-2 text-2xl font-semibold ${card.accent ?? "text-slate-900"}`}
            >
              {card.value}
            </p>
            {card.hint && (
              <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Invoices by status">
          <ul className="divide-y divide-slate-100">
            {INVOICE_STATUSES.map((status) => (
              <li
                key={status}
                className="flex items-center justify-between px-5 py-3"
              >
                <Link
                  href={`/invoices?status=${status}`}
                  className="hover:opacity-80"
                >
                  <StatusBadge status={status} />
                </Link>
                <span className="text-lg font-semibold text-slate-800">
                  {stats.invoicesByStatus[status]}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Recent payments" className="lg:col-span-2">
          {stats.recentPayments.length === 0 ? (
            <p className="px-5 py-6 text-sm text-slate-500">
              No payments recorded yet.
            </p>
          ) : (
            <PaymentsTable payments={stats.recentPayments} showInvoice />
          )}
        </Card>
      </div>
    </>
  );
}

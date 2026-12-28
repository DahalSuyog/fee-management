"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ReportButtons } from "@/components/invoices/report-buttons";
import { InvoicesTable } from "@/components/invoices-table";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Pagination } from "@/components/ui/pagination";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Spinner,
} from "@/components/ui/states";
import { withQuery } from "@/lib/api";
import { humanize } from "@/lib/format";
import {
  INVOICE_STATUSES,
  type Invoice,
  type InvoiceStatus,
  type Paginated,
} from "@/lib/types";
import { useApiData } from "@/lib/use-api";

const PAGE_SIZE = 10;

export default function InvoicesPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <InvoicesList />
    </Suspense>
  );
}

function InvoicesList() {
  const params = useSearchParams();
  const initialStatus = params.get("status") ?? "";
  const [status, setStatus] = useState<InvoiceStatus | "">(
    INVOICE_STATUSES.includes(initialStatus as InvoiceStatus)
      ? (initialStatus as InvoiceStatus)
      : "",
  );
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, error, loading, reload } = useApiData<Paginated<Invoice>>(
    withQuery("/invoices", { status, search, page, limit: PAGE_SIZE }),
  );

  return (
    <>
      <PageHeader
        title="Invoices"
        actions={
          <Link
            href="/invoices/new"
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            New invoice
          </Link>
        }
      />

      <Card>
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <Input
            type="search"
            placeholder="Search invoice number or student"
            className="max-w-xs"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <Select
            className="max-w-[10rem]"
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as InvoiceStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {INVOICE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
          </Select>
          {loading && data && <Spinner className="h-5 w-5 self-center" />}
          <ReportButtons
            status={status}
            search={search}
            disabled={!data || data.meta.total === 0}
          />
        </div>

        {error && <ErrorState message={error} onRetry={reload} />}
        {!data && loading && <LoadingState label="Loading invoices..." />}
        {data && data.data.length === 0 && (
          <EmptyState
            title="No invoices found"
            description={
              search || status
                ? "Try a different search or status."
                : "Create an invoice to bill a student."
            }
          />
        )}
        {data && data.data.length > 0 && (
          <>
            <InvoicesTable invoices={data.data} showStudent />
            <Pagination meta={data.meta} onPageChange={setPage} />
          </>
        )}
      </Card>
    </>
  );
}

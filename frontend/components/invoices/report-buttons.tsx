"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadFile, withQuery } from "@/lib/api";
import { todayISO } from "@/lib/format";
import type { InvoiceStatus } from "@/lib/types";

const FORMATS = [
  { format: "xlsx", label: "Excel" },
  { format: "pdf", label: "PDF" },
] as const;

type Format = (typeof FORMATS)[number]["format"];

interface ReportButtonsProps {
  status: InvoiceStatus | "";
  search: string;
  disabled?: boolean;
}

/** Downloads every invoice that matches the list's filters, not just one page. */
export function ReportButtons({
  status,
  search,
  disabled,
}: ReportButtonsProps) {
  const [downloading, setDownloading] = useState<Format | null>(null);
  const [error, setError] = useState("");

  async function download(format: Format) {
    setError("");
    setDownloading(format);
    try {
      await downloadFile(
        withQuery("/invoices/report", { format, status, search }),
        `invoices-${todayISO()}.${format}`,
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="ml-auto flex flex-wrap items-center gap-2">
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {FORMATS.map(({ format, label }) => (
        <Button
          key={format}
          variant="secondary"
          aria-label={`Download ${label} report`}
          disabled={disabled || downloading !== null}
          onClick={() => download(format)}
        >
          {downloading === format ? "Preparing..." : label}
        </Button>
      ))}
    </div>
  );
}

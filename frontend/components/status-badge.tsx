import type { InvoiceStatus, StudentStatus } from "@/lib/types";

const styles: Record<InvoiceStatus | StudentStatus, string> = {
  UNPAID: "bg-red-100 text-red-700 ring-red-200",
  PARTIAL: "bg-amber-100 text-amber-800 ring-amber-200",
  PAID: "bg-green-100 text-green-700 ring-green-200",
  ACTIVE: "bg-green-100 text-green-700 ring-green-200",
  INACTIVE: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function StatusBadge({
  status,
}: {
  status: InvoiceStatus | StudentStatus;
}) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[status]}`}
    >
      {status}
    </span>
  );
}

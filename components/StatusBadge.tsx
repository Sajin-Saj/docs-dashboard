import { STATUS_LABELS, STATUS_TONE } from "@/lib/format";
import type { InvoiceStatus } from "@/lib/types";

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  const tone = STATUS_TONE[status] ?? "neutral";
  return <span className={`badge badge-${tone}`}>{STATUS_LABELS[status] ?? status}</span>;
}

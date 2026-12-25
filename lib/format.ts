import type { InvoiceExtraction, InvoiceStatus } from "./types";

export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function formatMoney(value: number | null | undefined, currency?: string | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const code = (currency || "INR").toUpperCase();
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${code} ${value.toFixed(2)}`;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export const STATUS_LABELS: Record<InvoiceStatus, string> = {
  queued: "Queued",
  processing: "Processing",
  completed: "Completed",
  needs_review: "Needs review",
  reviewed: "Reviewed",
  failed: "Failed",
};

export const STATUS_TONE: Record<InvoiceStatus, "neutral" | "info" | "success" | "warning" | "danger" | "purple"> = {
  queued: "neutral",
  processing: "info",
  completed: "success",
  needs_review: "warning",
  reviewed: "purple",
  failed: "danger",
};

export function isTerminalStatus(status: InvoiceStatus | string): boolean {
  return ["completed", "needs_review", "reviewed", "failed"].includes(status);
}

export function parseNumeric(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.\-]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === "." || cleaned === "-.") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function numberToInput(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "";
  return String(value);
}

export type EditableLineItem = {
  key: string;
  description: string;
  quantity: string;
  unit_price: string;
  amount: string;
};

export type EditableFields = {
  vendor_name: string;
  invoice_number: string;
  invoice_date: string;
  currency: string;
  line_items: EditableLineItem[];
  subtotal: string;
  tax: string;
  discount: string;
  total: string;
};

let keySeed = 0;
export function nextLineKey(): string {
  keySeed += 1;
  return `line-${Date.now()}-${keySeed}`;
}

export function toEditable(extraction: InvoiceExtraction): EditableFields {
  return {
    vendor_name: extraction.vendor_name ?? "",
    invoice_number: extraction.invoice_number ?? "",
    invoice_date: extraction.invoice_date ?? "",
    currency: extraction.currency ?? "",
    line_items: (extraction.line_items || []).map((item) => ({
      key: nextLineKey(),
      description: item.description ?? "",
      quantity: numberToInput(item.quantity),
      unit_price: numberToInput(item.unit_price),
      amount: numberToInput(item.amount),
    })),
    subtotal: numberToInput(extraction.subtotal),
    tax: numberToInput(extraction.tax),
    discount: numberToInput(extraction.discount),
    total: numberToInput(extraction.total),
  };
}

export function fromEditable(fields: EditableFields): InvoiceExtraction {
  return {
    vendor_name: fields.vendor_name.trim() || null,
    invoice_number: fields.invoice_number.trim() || null,
    invoice_date: fields.invoice_date.trim() || null,
    currency: fields.currency.trim().toUpperCase() || null,
    line_items: fields.line_items.map((item) => {
      const quantity = parseNumeric(item.quantity) ?? 0;
      const unitPrice = parseNumeric(item.unit_price);
      const amount = parseNumeric(item.amount) ?? (unitPrice !== null ? Math.round(quantity * unitPrice * 100) / 100 : 0);
      return { description: item.description.trim(), quantity, unit_price: unitPrice, amount };
    }),
    subtotal: parseNumeric(fields.subtotal),
    tax: parseNumeric(fields.tax),
    discount: parseNumeric(fields.discount),
    total: parseNumeric(fields.total),
  };
}

export function blankLineItem(): EditableLineItem {
  return { key: nextLineKey(), description: "", quantity: "1", unit_price: "", amount: "" };
}

/** Flag labels shown on the review form. */
export function flagLabel(field: string): string {
  if (field === "tax") return "Tax";
  if (field === "total") return "Total";
  if (field === "subtotal") return "Subtotal";
  if (field === "discount") return "Discount";
  if (field === "invoice_date") return "Invoice date";
  if (field === "vendor_name") return "Vendor";
  if (field === "currency") return "Currency";
  if (field === "line_items") return "Line items";
  if (field === "ocr") return "OCR quality";
  const line = field.match(/^line_items\[(\d+)\](?:\.(\w+))?$/);
  if (line) {
    const part = line[2] ? ` ${line[2].replace("_", " ")}` : "";
    return `Line ${Number(line[1]) + 1}${part}`;
  }
  return field.replaceAll("_", " ");
}

export function isFieldFlagged(flagged: string[], field: string, lineIndex?: number, linePart?: string): boolean {
  if (flagged.includes(field)) return true;
  if (lineIndex !== undefined) {
    if (flagged.includes("line_items")) return true;
    if (linePart && (flagged.includes(`line_items[${lineIndex}].${linePart}`) || flagged.includes(`line_items[${lineIndex}]`))) return true;
  }
  return false;
}

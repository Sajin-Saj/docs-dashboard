import type { ValidationCheck } from "./types";
import { parseNumeric, type EditableFields } from "./format";

const TOLERANCE = 0.05;

function close(a: number, b: number, tol = TOLERANCE): boolean {
  return Math.abs(a - b) <= tol + 1e-9;
}

export function parseInvoiceDate(value: string): Date | null {
  const s = value.trim();
  if (!s) return null;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
    return d.getUTCFullYear() === Number(iso[1]) && d.getUTCMonth() === Number(iso[2]) - 1 && d.getUTCDate() === Number(iso[3]) ? d : null;
  }
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(Number(dmy[3]), month - 1, day));
      if (d.getUTCMonth() === month - 1) return d;
    }
  }
  return null;
}

/**
 * Client-side mirror of the backend's deterministic checks, so the reviewer sees totals
 * update and flags clear (or appear) as they type - before saving.
 */
export function validateEditableFields(fields: EditableFields): { checks: ValidationCheck[]; flagged: string[] } {
  const checks: ValidationCheck[] = [];
  const flagged: string[] = [];

  const check = (code: string, passed: boolean, message: string, field?: string) => {
    checks.push({ code, passed, message });
    if (!passed && field && !flagged.includes(field)) flagged.push(field);
  };

  const vendor = fields.vendor_name.trim();
  const dateRaw = fields.invoice_date.trim();
  const total = parseNumeric(fields.total);
  const subtotal = parseNumeric(fields.subtotal);
  const tax = parseNumeric(fields.tax) ?? 0;
  const discount = parseNumeric(fields.discount) ?? 0;

  check("required_vendor_name", Boolean(vendor), vendor ? "Vendor name is present" : "Vendor name is missing", "vendor_name");
  check("required_total", total !== null, total !== null ? "Total is present" : "Total is missing", "total");
  const parsedDate = parseInvoiceDate(dateRaw);
  check("date_parseable", parsedDate !== null, parsedDate ? `Invoice date parses as ${parsedDate.toISOString().slice(0, 10)}` : `Invoice date "${dateRaw || "—"}" is not a recognised date`, "invoice_date");

  const items = fields.line_items.map((item) => ({
    description: item.description.trim(),
    quantity: parseNumeric(item.quantity) ?? 0,
    unitPrice: parseNumeric(item.unit_price),
    amount: parseNumeric(item.amount) ?? 0,
  }));
  const nonEmpty = items.filter((it) => it.description !== "" || it.amount !== 0 || it.unitPrice !== null);
  check("line_items_present", nonEmpty.length > 0, `${nonEmpty.length} line item${nonEmpty.length === 1 ? "" : "s"} extracted`, "line_items");

  let mathOk = true;
  nonEmpty.forEach((item, index) => {
    const originalIndex = fields.line_items.findIndex((li) => li.key === fields.line_items[index]?.key);
    if (item.unitPrice !== null && item.quantity > 0) {
      const expected = item.quantity * item.unitPrice;
      if (!close(expected, item.amount, Math.max(TOLERANCE, 0.005 * item.amount))) {
        mathOk = false;
        const field = `line_items[${originalIndex >= 0 ? originalIndex : index}].amount`;
        if (!flagged.includes(field)) flagged.push(field);
        checks.push({ code: "line_item_math", passed: false, message: `Line ${index + 1}: ${item.quantity} × ${item.unitPrice} = ${expected.toFixed(2)}, amount shows ${item.amount.toFixed(2)}` });
      }
    }
  });
  if (mathOk) checks.push({ code: "line_item_math", passed: true, message: "All line amounts equal quantity × unit price" });

  const itemsSum = nonEmpty.reduce((sum, it) => sum + it.amount, 0);
  if (subtotal !== null && nonEmpty.length > 0) {
    const ok = close(itemsSum, subtotal, Math.max(TOLERANCE, 0.01 * nonEmpty.length));
    check("subtotal_matches_items", ok, `Items sum ${itemsSum.toFixed(2)} vs subtotal ${subtotal.toFixed(2)}`, "subtotal");
  }
  if (total !== null) {
    const base = subtotal !== null ? subtotal : nonEmpty.length > 0 ? itemsSum : null;
    if (base === null) {
      check("total_adds_up", false, "Cannot verify total: no subtotal or line items", "total");
    } else {
      const expected = base + tax - discount;
      check("total_adds_up", close(expected, total), `Expected total ${expected.toFixed(2)}, invoice shows ${total.toFixed(2)}`, "total");
    }
  }
  return { checks, flagged };
}

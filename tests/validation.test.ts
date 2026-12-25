import { describe, expect, it } from "vitest";
import { DEMO_EXTRACTION } from "@/lib/demo-data";
import { fromEditable, toEditable } from "@/lib/format";
import { parseInvoiceDate, validateEditableFields } from "@/lib/validation";

function cleanFields() {
  return toEditable(DEMO_EXTRACTION);
}

describe("client-side invoice checks", () => {
  it("passes the clean demo invoice", () => {
    const report = validateEditableFields(cleanFields());
    expect(report.flagged).toEqual([]);
    expect(report.checks.every((c) => c.passed)).toBe(true);
    expect(report.checks.map((c) => c.code)).toContain("total_adds_up");
  });

  it("flags the total when it no longer adds up", () => {
    const fields = cleanFields();
    fields.total = "56000";
    const report = validateEditableFields(fields);
    expect(report.flagged).toContain("total");
    expect(report.checks.find((c) => c.code === "total_adds_up")?.passed).toBe(false);
  });

  it("flags line math when an amount is edited out of sync and cascades to subtotal/total", () => {
    const fields = cleanFields();
    fields.line_items[0].amount = "41000";
    const report = validateEditableFields(fields);
    expect(report.flagged).toContain("line_items[0].amount");
    expect(report.flagged).toContain("subtotal");
    expect(report.flagged).not.toContain("total"); // subtotal + tax still equals total
  });

  it("flags an invalid date and clears it when fixed to ISO", () => {
    const fields = cleanFields();
    fields.invoice_date = "09/13/2024-invalid";
    expect(validateEditableFields(fields).flagged).toContain("invoice_date");
    fields.invoice_date = "09/12/2024"; // DD/MM/YYYY accepted
    expect(validateEditableFields(fields).flagged).toEqual([]);
  });

  it("requires vendor, total and at least one line item", () => {
    const fields = cleanFields();
    fields.vendor_name = "   ";
    fields.total = "";
    fields.line_items = [];
    fields.subtotal = "";
    const flagged = validateEditableFields(fields).flagged;
    expect(flagged).toEqual(expect.arrayContaining(["vendor_name", "total", "line_items"]));
  });

  it("handles multiple line items and adding an empty row", () => {
    const fields = cleanFields();
    fields.line_items.push({ key: "new", description: "", quantity: "1", unit_price: "", amount: "" });
    const report = validateEditableFields(fields);
    expect(report.flagged).toEqual([]); // trailing blank row is ignored
    fields.line_items[2].quantity = "2";
    fields.line_items[2].unit_price = "500";
    fields.line_items[2].amount = "1000";
    fields.subtotal = "48372.46";
    fields.total = "56899.50";
    expect(validateEditableFields(fields).flagged).toEqual([]);
    expect(fromEditable(fields).line_items).toHaveLength(3);
  });

  it("parses ISO, DD/MM/YYYY and rejects impossible dates", () => {
    expect(parseInvoiceDate("2024-12-09")?.toISOString().slice(0, 10)).toBe("2024-12-09");
    expect(parseInvoiceDate("31/01/2025")?.toISOString().slice(0, 10)).toBe("2025-01-31");
    expect(parseInvoiceDate("2025-02-30")).toBeNull();
    expect(parseInvoiceDate("not a date")).toBeNull();
    expect(parseInvoiceDate("")).toBeNull();
  });
});

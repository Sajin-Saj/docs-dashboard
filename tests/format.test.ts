import { describe, expect, it } from "vitest";
import { DEMO_EXTRACTION } from "@/lib/demo-data";
import { flagLabel, formatMoney, fromEditable, isFieldFlagged, parseNumeric, toEditable } from "@/lib/format";

describe("formatting helpers", () => {
  it("formats INR with Indian digit grouping and falls back for unknown currencies", () => {
    expect(formatMoney(55899.5, "INR")).toContain("55,899.50");
    expect(formatMoney(180, "USD")).toContain("180.00");
    expect(formatMoney(null, "INR")).toBe("—");
    expect(formatMoney(10, "ZZZ").replace(/\u00a0/g, " ")).toBe("ZZZ 10.00");
  });

  it("parses loose numeric strings and rejects junk", () => {
    expect(parseNumeric("1,234.50")).toBe(1234.5);
    expect(parseNumeric("₹ 500")).toBe(500);
    expect(parseNumeric("")).toBeNull();
    expect(parseNumeric("-")).toBeNull();
    expect(parseNumeric("abc")).toBeNull();
  });

  it("produces readable flag labels", () => {
    expect(flagLabel("tax")).toBe("Tax");
    expect(flagLabel("invoice_date")).toBe("Invoice date");
    expect(flagLabel("line_items[1].amount")).toBe("Line 2 amount");
    expect(flagLabel("line_items")).toBe("Line items");
    expect(flagLabel("ocr")).toBe("OCR quality");
  });

  it("matches field flags and line-level flags", () => {
    expect(isFieldFlagged(["tax"], "tax")).toBe(true);
    expect(isFieldFlagged(["tax"], "total")).toBe(false);
    expect(isFieldFlagged(["line_items[1].amount"], "line_items", 1, "amount")).toBe(true);
    expect(isFieldFlagged(["line_items[1].amount"], "line_items", 0, "amount")).toBe(false);
    expect(isFieldFlagged(["line_items"], "line_items", 3, "description")).toBe(true);
  });

  it("round-trips demo extraction through editable form state", () => {
    const editable = toEditable(DEMO_EXTRACTION);
    expect(editable.line_items).toHaveLength(2);
    const back = fromEditable(editable);
    expect(back.vendor_name).toBe("Aurora Print House");
    expect(back.invoice_date).toBe("2024-12-09");
    expect(back.total).toBe(55899.5);
    expect(back.line_items[0]).toEqual({ description: "Ergonomic Chair", quantity: 6, unit_price: 6895.9, amount: 41375.4 });
    expect(back.currency).toBe("INR");
  });

  it("recomputes missing line amount from quantity and unit price", () => {
    const editable = toEditable(DEMO_EXTRACTION);
    editable.line_items[0].amount = "";
    const back = fromEditable(editable);
    expect(back.line_items[0].amount).toBeCloseTo(41375.4, 2);
  });
});

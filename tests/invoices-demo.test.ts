import { afterEach, describe, expect, it, vi } from "vitest";
import { createInvoice, getInvoice, invoiceFileUrl, reviewInvoice } from "@/lib/invoices";

describe("demo invoice flow (client-side simulation)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("moves a job queued -> processing -> needs_review over time", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T10:00:00.000Z"));
    const { id, status } = await createInvoice(null);
    expect(id.startsWith("demo-")).toBe(true);
    expect(status).toBe("queued");

    const queued = await getInvoice(id);
    expect(queued.status).toBe("queued");
    expect(queued.extraction).toBeNull();
    expect(queued.progress).toBeLessThan(20);

    vi.advanceTimersByTime(1100);
    const processing = await getInvoice(id);
    expect(processing.status).toBe("processing");
    expect(processing.progress).toBeGreaterThan(20);

    vi.advanceTimersByTime(500);
    expect((await getInvoice(id)).progress).toBeGreaterThan(50);

    vi.advanceTimersByTime(1200);
    const done = await getInvoice(id);
    expect(done.status).toBe("needs_review");
    expect(done.extraction?.vendor_name).toBe("Aurora Print House");
    expect(done.flagged_fields).toEqual(["tax"]);
    expect(done.validation?.checks.some((c) => !c.passed)).toBe(true);
  });

  it("serves the sample invoice and review flow without persistence in a non-browser env", async () => {
    const latest = await getInvoice("demo-latest");
    expect(latest.status).toBe("needs_review");
    expect(latest.extraction?.total).toBe(55899.5);
    expect(invoiceFileUrl("demo-latest")).toBe("/demo/invoice_0000.png");
    const result = await reviewInvoice("demo-latest", latest.extraction!, "checked tax", []);
    expect(result).toMatchObject({ id: "demo-latest", status: "reviewed", note: "checked tax" });
    // without window.sessionStorage (node), the record still loads as the untouched demo invoice
    expect((await getInvoice("demo-latest")).status).toBe("needs_review");
  });
});

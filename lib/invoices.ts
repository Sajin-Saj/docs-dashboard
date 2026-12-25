import { DEMO_EXTRACTION, DEMO_VALIDATION, DEMO_FILE_URL, demoInvoiceRecord } from "./demo-data";
import { isDemoMode } from "./format";
import type { InvoiceExtraction, InvoiceRecord } from "./types";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const DEMO_QUEUED_UNTIL = 900;
const DEMO_DONE_AT = 2600;

function storeKey(id: string): string {
  return `ll_demo_review_${id}`;
}

function readReviewed(id: string): { extraction: InvoiceExtraction; note: string | null; reviewed_at: string; flagged_fields: string[] } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(storeKey(id));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function readError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (typeof body?.detail === "string") return body.detail;
    if (Array.isArray(body?.detail)) return body.detail.map((d: { msg?: string }) => d.msg ?? "Invalid input").join("; ");
  } catch {
    // not JSON
  }
  if (response.status === 401) return "Your session has expired. Please sign in again.";
  if (response.status === 429) return "Rate limit reached. Wait a moment and try again.";
  return `Request failed with HTTP ${response.status}.`;
}

export async function createInvoice(file: File | null): Promise<{ id: string; status: string }> {
  if (isDemoMode()) {
    const id = `demo-${Date.now()}`;
    if (typeof window !== "undefined" && file) {
      window.sessionStorage.setItem(`ll_demo_file_${id}`, file.name);
    }
    return { id, status: "queued" };
  }
  if (!file) throw new ApiError(400, "Choose an invoice file (PDF, PNG, JPEG, TIFF or WebP).");
  const form = new FormData();
  form.append("file", file);
  let response: Response;
  try {
    response = await fetch("/api/invoices", { method: "POST", body: form });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection and try again.");
  }
  if (!response.ok) throw new ApiError(response.status, await readError(response));
  return response.json();
}

export async function getInvoice(id: string): Promise<InvoiceRecord> {
  if (isDemoMode()) {
    const base = demoInvoiceRecord(id);
    const reviewed = readReviewed(id);
    if (reviewed) {
      return {
        ...base, status: "reviewed", reviewed_extraction: reviewed.extraction, review_note: reviewed.note,
        reviewed_at: reviewed.reviewed_at, flagged_fields: reviewed.flagged_fields,
      };
    }
    if (id === "demo-latest") return base;
    const startedAt = Number(id.replace(/^demo-/, ""));
    const elapsed = Date.now() - startedAt;
    const createdAt = new Date(startedAt).toISOString();
    if (Number.isFinite(elapsed) && elapsed < DEMO_QUEUED_UNTIL) {
      return { ...base, status: "queued", progress: 8, extraction: null, validation: null, flagged_fields: null, ocr_confidence: null, processing_ms: null, created_at: createdAt, started_at: null, completed_at: null };
    }
    if (Number.isFinite(elapsed) && elapsed < DEMO_DONE_AT) {
      const progress = elapsed < 1500 ? 24 : elapsed < 2150 ? 56 : 84;
      return { ...base, status: "processing", progress, extraction: null, validation: null, flagged_fields: null, ocr_confidence: 69.2, processing_ms: null, created_at: createdAt, started_at: createdAt, completed_at: null };
    }
    const filename = (typeof window !== "undefined" && window.sessionStorage.getItem(`ll_demo_file_${id}`)) || base.filename;
    return { ...base, filename, created_at: createdAt, started_at: createdAt, completed_at: new Date(startedAt + DEMO_DONE_AT).toISOString(), processing_ms: DEMO_DONE_AT };
  }
  let response: Response;
  try {
    response = await fetch(`/api/invoices/${encodeURIComponent(id)}`, { cache: "no-store" });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection and try again.");
  }
  if (!response.ok) throw new ApiError(response.status, await readError(response));
  return response.json();
}

export async function reviewInvoice(
  id: string, extraction: InvoiceExtraction, note: string | null, clientFlagged: string[],
): Promise<{ id: string; status: string; extraction: InvoiceExtraction; note: string | null }> {
  if (isDemoMode()) {
    const reviewedAt = new Date().toISOString();
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(storeKey(id), JSON.stringify({ extraction, note, reviewed_at: reviewedAt, flagged_fields: clientFlagged }));
    }
    return { id, status: "reviewed", extraction, note };
  }
  let response: Response;
  try {
    response = await fetch(`/api/invoices/${encodeURIComponent(id)}/review`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ extraction, note }),
    });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection and try again.");
  }
  if (!response.ok) throw new ApiError(response.status, await readError(response));
  const body = await response.json();
  return { id: body.id ?? id, status: body.status ?? "reviewed", extraction: body.reviewed_extraction ?? extraction, note: body.review_note ?? note };
}

export async function listInvoices(): Promise<InvoiceRecord[]> {
  if (isDemoMode()) {
    return [await getInvoice("demo-latest")];
  }
  let response: Response;
  try {
    response = await fetch("/api/invoices?limit=50", { cache: "no-store" });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection and try again.");
  }
  if (!response.ok) throw new ApiError(response.status, await readError(response));
  const body = await response.json();
  return Array.isArray(body.items) ? body.items : [];
}

export function invoiceFileUrl(id: string): string {
  return isDemoMode() ? DEMO_FILE_URL : `/api/invoices/${encodeURIComponent(id)}/file`;
}

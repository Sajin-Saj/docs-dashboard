export type LineItem = {
  description: string;
  quantity: number;
  unit_price: number | null;
  amount: number;
};

export type InvoiceExtraction = {
  vendor_name: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  currency: string | null;
  line_items: LineItem[];
  subtotal: number | null;
  tax: number | null;
  discount: number | null;
  total: number | null;
  field_confidence?: Record<string, number>;
};

export type ValidationCheck = {
  code: string;
  passed: boolean;
  message: string;
};

export type ValidationReport = {
  checks: ValidationCheck[];
  flagged_fields: string[];
  needs_review: boolean;
};

export type InvoiceStatus = "queued" | "processing" | "completed" | "needs_review" | "reviewed" | "failed";

export type InvoiceRecord = {
  id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  status: InvoiceStatus;
  progress: number;
  attempts: number;
  error_code: string | null;
  error_message: string | null;
  ocr_confidence: number | null;
  extraction: InvoiceExtraction | null;
  validation: ValidationReport | null;
  flagged_fields: string[] | null;
  llm_model: string | null;
  processing_ms: number | null;
  reviewed_extraction: InvoiceExtraction | null;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
};

export type Source = {
  index: number;
  chunk_id?: number;
  document_id?: string;
  title: string;
  page: number;
  snippet: string;
  score: number;
};

export type Citation = {
  index: number;
  document_id?: string;
  title: string;
  page: number;
};

export type ChatDone = {
  answer: string;
  citations: Citation[];
  grounded: boolean;
  refused: boolean;
  insufficient_context: boolean;
  reason: string | null;
  latency_ms: number;
};

export type ChatEvent =
  | { type: "sources"; sources: Source[]; retrieval_ms?: number; rerank_used?: boolean }
  | { type: "token"; token: string }
  | ({ type: "done" } & ChatDone)
  | { type: "error"; message: string };

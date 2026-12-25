"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { IconAlert, IconArrowLeft, IconCheck, IconPlus, IconTrash, IconX } from "@/components/Icons";
import { StatusBadge } from "@/components/StatusBadge";
import {
  blankLineItem, cn, flagLabel, formatBytes, formatDateTime, formatMoney, fromEditable, isDemoMode, isFieldFlagged, isTerminalStatus,
  parseNumeric, toEditable, type EditableFields, type EditableLineItem,
} from "@/lib/format";
import { getInvoice, invoiceFileUrl, reviewInvoice } from "@/lib/invoices";
import type { InvoiceRecord, ValidationCheck } from "@/lib/types";
import { validateEditableFields } from "@/lib/validation";

const DEMO = isDemoMode();
type ScalarField = "vendor_name" | "invoice_number" | "invoice_date" | "currency" | "subtotal" | "discount" | "tax" | "total";
type LinePart = "description" | "quantity" | "unit_price" | "amount";

function recomputeAmount(item: EditableLineItem, quantity: string, unitPrice: string): string {
  const q = parseNumeric(quantity);
  const u = parseNumeric(unitPrice);
  if (q === null || u === null) return item.amount;
  return String(Math.round(q * u * 100) / 100);
}

export default function InvoiceReviewPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(String(params.id ?? ""));
  const [record, setRecord] = useState<InvoiceRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [fields, setFields] = useState<EditableFields | null>(null);
  const [originalFields, setOriginalFields] = useState<EditableFields | null>(null);
  const [serverFlags, setServerFlags] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [edited, setEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  // Load the invoice record (and re-load while the job is still running).
  useEffect(() => {
    let cancelled = false;
    if (!id) return;
    setLoading(true);
    setLoadError(null);
    getInvoice(id)
      .then((rec) => { if (!cancelled) { setRecord(rec); setLoading(false); } })
      .catch((err) => { if (!cancelled) { setLoadError(err instanceof Error ? err.message : "Could not load this invoice."); setLoading(false); } });
    return () => { cancelled = true; };
  }, [id, reloadTick]);

  useEffect(() => {
    if (!record || !["queued", "processing"].includes(record.status)) return;
    const timer = setTimeout(() => setReloadTick((n) => n + 1), DEMO ? 350 : 1200);
    return () => clearTimeout(timer);
  }, [record]);

  // Initialise the editable form once the record has extraction data.
  useEffect(() => {
    if (!record || fields) return;
    const extraction = record.reviewed_extraction ?? record.extraction;
    if (!extraction) return;
    const editable = toEditable(extraction);
    setFields(editable);
    setOriginalFields(editable);
    setServerFlags(record.flagged_fields ?? []);
    setNote(record.review_note ?? "");
  }, [record, fields]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const clientReport = useMemo(() => (fields ? validateEditableFields(fields) : { checks: [] as ValidationCheck[], flagged: [] as string[] }), [fields]);
  const displayedFlags = useMemo(
    () => Array.from(new Set([...clientReport.flagged, ...serverFlags])),
    [clientReport.flagged, serverFlags],
  );
  const confidenceChecks = useMemo(() => {
    if (!record || record.status === "reviewed") return [];
    return (record.validation?.checks ?? []).filter((c) => c.code.startsWith("field_confidence_") || c.code === "ocr_confidence");
  }, [record]);
  const allChecks = useMemo(() => [...confidenceChecks, ...clientReport.checks], [confidenceChecks, clientReport.checks]);

  const updateField = useCallback((key: ScalarField, value: string) => {
    setEdited(true);
    setFields((prev) => (prev ? { ...prev, [key]: value } : prev));
  }, []);

  const updateLine = useCallback((key: string, part: LinePart, value: string) => {
    setEdited(true);
    setFields((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        line_items: prev.line_items.map((item) => {
          if (item.key !== key) return item;
          if (part === "quantity" || part === "unit_price") {
            const next = { ...item, [part]: value };
            return { ...next, amount: recomputeAmount(next, next.quantity, next.unit_price) };
          }
          return { ...item, [part]: value };
        }),
      };
    });
  }, []);

  const addLine = useCallback(() => {
    setEdited(true);
    setFields((prev) => (prev ? { ...prev, line_items: [...prev.line_items, blankLineItem()] } : prev));
  }, []);

  const removeLine = useCallback((key: string) => {
    setEdited(true);
    setFields((prev) => (prev ? { ...prev, line_items: prev.line_items.filter((item) => item.key !== key) } : prev));
  }, []);

  function resetForm() {
    if (!originalFields) return;
    setFields({ ...originalFields, line_items: originalFields.line_items.map((item) => ({ ...item })) });
    setNote(record?.review_note ?? "");
    setEdited(false);
    setSaveError(null);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fields || !record) return;
    setSaving(true);
    setSaveError(null);
    try {
      const extraction = fromEditable(fields);
      const report = validateEditableFields(fields);
      const cleanNote = note.trim() || null;
      const saved = await reviewInvoice(record.id, extraction, cleanNote, report.flagged);
      const nextFields = toEditable(saved.extraction);
      setRecord((prev) => (prev ? {
        ...prev, status: "reviewed",
        reviewed_extraction: saved.extraction, review_note: saved.note, reviewed_at: new Date().toISOString(),
        flagged_fields: report.flagged,
      } : prev));
      setFields(nextFields);
      setOriginalFields(nextFields);
      setServerFlags(report.flagged);
      setNote(saved.note ?? "");
      setEdited(false);
      setToast({ kind: "success", text: "Corrections saved — invoice marked as reviewed." });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the review. Please try again.";
      setSaveError(message);
      setToast({ kind: "error", text: message });
    } finally {
      setSaving(false);
    }
  }

  // ---------------------------------------------------------------- non-review states
  if (loadError && !record) {
    return (
      <div className="card center-state">
        <div className="file-icon" style={{ margin: "0 auto", background: "var(--danger-soft)", color: "var(--danger)" }}><IconAlert size={22} /></div>
        <h2>We couldn&apos;t load this invoice</h2>
        <p className="muted" style={{ marginBottom: 18 }}>{loadError}</p>
        <div className="row" style={{ justifyContent: "center" }}>
          <button type="button" className="btn btn-primary" onClick={() => setReloadTick((n) => n + 1)}>Try again</button>
          <Link href="/dashboard" className="btn btn-secondary">Back to dashboard</Link>
        </div>
      </div>
    );
  }

  if ((loading && !record) || (record && ["queued", "processing"].includes(record.status))) {
    return (
      <div className="card center-state">
        <span className="spinner lg" />
        <h2>{record ? "Extraction is still running" : "Loading invoice…"}</h2>
        <p className="muted">{record ? `Status: ${record.status} · ${record.progress}% — this page refreshes automatically.` : "Fetching the job record."}</p>
      </div>
    );
  }

  if (record && record.status === "failed" && !fields) {
    return (
      <div className="card center-state">
        <div className="file-icon" style={{ margin: "0 auto", background: "var(--danger-soft)", color: "var(--danger)" }}><IconAlert size={22} /></div>
        <h2>Extraction failed</h2>
        <p className="muted" style={{ marginBottom: 6 }}><strong>{record.error_code || "processing_error"}</strong></p>
        <p className="muted" style={{ marginBottom: 18 }}>{record.error_message || "The worker could not process this document."}</p>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link href="/upload" className="btn btn-primary">Upload another invoice</Link>
          <Link href="/dashboard" className="btn btn-secondary">Back to dashboard</Link>
        </div>
      </div>
    );
  }

  if (!record || !fields) {
    return (
      <div className="card center-state">
        <span className="spinner lg" />
        <h2>Loading invoice…</h2>
      </div>
    );
  }

  const fileUrl = invoiceFileUrl(record.id);
  const isPdf = record.content_type === "application/pdf";
  const currency = fields.currency || "INR";
  const reviewed = record.status === "reviewed";
  const liveSubtotal = fields.line_items.reduce((sum, item) => sum + (parseNumeric(item.amount) ?? 0), 0);
  const extractionForTitle = record.reviewed_extraction ?? record.extraction;

  return (
    <>
      <div className="page-head">
        <div>
          <Link href="/dashboard" className="small" style={{ display: "inline-flex", alignItems: "center", gap: 5, marginBottom: 8, fontWeight: 600 }}><IconArrowLeft size={14} /> Back to dashboard</Link>
          <h1>Review invoice</h1>
          <p className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <span>{record.filename}</span><span className="muted">·</span>
            <span className="muted">{formatBytes(record.size_bytes)}</span><span className="muted">·</span>
            <span className="muted">Uploaded {formatDateTime(record.created_at)}</span>
          </p>
        </div>
        <div className="row">
          <StatusBadge status={record.status} />
        </div>
      </div>

      {DEMO ? (
        <div className="demo-banner">
          <span className="dot" /> <strong>Demo review</strong> — this sample invoice was flagged on <code>tax</code> because the model&apos;s confidence was 0.62. Fix anything you like, then save; your review is kept in this browser tab only.
        </div>
      ) : null}

      {displayedFlags.length > 0 ? (
        <div className="alert alert-warning" style={{ marginBottom: 18 }} role="status">
          <IconAlert size={18} />
          <div className="grow">
            <strong>{displayedFlags.length} field{displayedFlags.length === 1 ? "" : "s"} flagged for review.</strong>{" "}
            Check the highlighted {displayedFlags.length === 1 ? "field" : "fields"} against the document on the left, edit if needed, then save.
            <div className="flag-summary" style={{ marginTop: 8 }}>
              {displayedFlags.map((flag) => <span key={flag} className="badge badge-warning">{flagLabel(flag)}</span>)}
            </div>
          </div>
        </div>
      ) : reviewed ? (
        <div className="alert alert-success" style={{ marginBottom: 18 }} role="status">
          <IconCheck size={18} /> <span><strong>Reviewed by a human.</strong> This saved version is now the final record{record.reviewed_at ? ` (${formatDateTime(record.reviewed_at)})` : ""}.</span>
        </div>
      ) : (
        <div className="alert alert-success" style={{ marginBottom: 18 }} role="status">
          <IconCheck size={18} /> <span><strong>All deterministic checks passed.</strong> Give the fields a quick look and save to confirm.</span>
        </div>
      )}

      <div className="split">
        {/* ------------------------------ left: source document ------------------------------ */}
        <div className="doc-pane">
          <div className="card">
            <div className="card-header">
              <span className="card-title">Source document</span>
              <span className="small muted">{extractionForTitle ? `Extracted by ${record.llm_model || "LLM"} · OCR ${record.ocr_confidence?.toFixed(1) ?? "—"}%` : ""}</span>
            </div>
            <div className="card-pad" style={{ paddingTop: 16 }}>
              <div className="doc-meta">
                <span className="pill">{record.filename}</span>
                <span className="pill">{isPdf ? "PDF" : "Image"}</span>
                {record.processing_ms ? <span className="pill">{(record.processing_ms / 1000).toFixed(2)} s pipeline</span> : null}
                <span className="pill">{record.id}</span>
              </div>
              <div className="doc-frame">
                {isPdf && !DEMO ? (
                  <iframe title={`Source document ${record.filename}`} src={fileUrl} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={fileUrl} alt={`Source document ${record.filename}`} />
                )}
              </div>
              <div className="doc-actions">
                <a href={fileUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Open original in new tab ↗</a>
                <span className="small muted" style={{ alignSelf: "center" }}>Compare this page with the fields on the right. Amber fields need your attention.</span>
              </div>
            </div>
          </div>
        </div>

        {/* ------------------------------ right: editable fields ------------------------------ */}
        <div className="stack">
          <form className="card" onSubmit={handleSave} noValidate>
            <div className="card-header">
              <div>
                <span className="card-title">Extracted fields</span>
                <div className="small muted">{reviewed ? "Showing the saved review. You can still edit and save again." : "Edit any field. Totals re-check as you type."}</div>
              </div>
              {edited ? <span className="badge badge-info">Unsaved edits</span> : reviewed ? <span className="badge badge-purple">Saved review</span> : <span className="badge badge-neutral">Extracted</span>}
            </div>

            <div className="card-pad" style={{ paddingTop: 18 }}>
              <div className="form-grid">
                <label className="field" style={{ gridColumn: "1 / -1" }}>
                  <span className="label">Vendor name</span>
                  <input className={cn("input", isFieldFlagged(displayedFlags, "vendor_name") && "input-flagged")} value={fields.vendor_name} onChange={(e) => updateField("vendor_name", e.target.value)} placeholder="Vendor / supplier" aria-label="Vendor name" />
                  {isFieldFlagged(displayedFlags, "vendor_name") ? <span className="field-hint">Flagged — verify against the document</span> : null}
                </label>
                <label className="field">
                  <span className="label">Invoice number</span>
                  <input className={cn("input", isFieldFlagged(displayedFlags, "invoice_number") && "input-flagged")} value={fields.invoice_number} onChange={(e) => updateField("invoice_number", e.target.value)} placeholder="INV-…" aria-label="Invoice number" />
                </label>
                <label className="field">
                  <span className="label">Invoice date</span>
                  <input className={cn("input", isFieldFlagged(displayedFlags, "invoice_date") && "input-flagged")} value={fields.invoice_date} onChange={(e) => updateField("invoice_date", e.target.value)} placeholder="YYYY-MM-DD" aria-label="Invoice date" />
                  {isFieldFlagged(displayedFlags, "invoice_date") ? <span className="field-hint">Flagged — use YYYY-MM-DD or DD/MM/YYYY</span> : null}
                </label>
                <label className="field">
                  <span className="label">Currency</span>
                  <input className={cn("input", isFieldFlagged(displayedFlags, "currency") && "input-flagged")} value={fields.currency} onChange={(e) => updateField("currency", e.target.value)} placeholder="INR" aria-label="Currency" />
                </label>
                <div className="field">
                  <span className="label">Line items subtotal</span>
                  <div className="input" style={{ background: "#f8fafc", color: "var(--ink-2)", fontWeight: 600 }}>{formatMoney(liveSubtotal, currency)}</div>
                </div>
              </div>

              <div className="section-label">Line items</div>
              {fields.line_items.length === 0 ? (
                <p className="small muted" style={{ marginBottom: 10 }}>No line items yet. Add one below, or rely on the totals.</p>
              ) : (
                <div className="stack-sm">
                  <div className="form-grid-3 line-head" aria-hidden="true">
                    <span>Description</span><span>Qty</span><span>Unit price</span><span>Amount</span><span />
                  </div>
                  {fields.line_items.map((item, index) => {
                    const descFlagged = isFieldFlagged(displayedFlags, "line_items", index, "description");
                    const qtyFlagged = isFieldFlagged(displayedFlags, "line_items", index, "quantity");
                    const unitFlagged = isFieldFlagged(displayedFlags, "line_items", index, "unit_price");
                    const amountFlagged = isFieldFlagged(displayedFlags, "line_items", index, "amount");
                    return (
                      <div className="form-grid-3" key={item.key}>
                        <input className={cn("input input-sm", descFlagged && "input-flagged")} value={item.description} onChange={(e) => updateLine(item.key, "description", e.target.value)} placeholder="Item description" aria-label={`Line ${index + 1} description`} />
                        <input className={cn("input input-sm", qtyFlagged && "input-flagged")} value={item.quantity} onChange={(e) => updateLine(item.key, "quantity", e.target.value)} inputMode="decimal" aria-label={`Line ${index + 1} quantity`} />
                        <input className={cn("input input-sm", unitFlagged && "input-flagged")} value={item.unit_price} onChange={(e) => updateLine(item.key, "unit_price", e.target.value)} inputMode="decimal" aria-label={`Line ${index + 1} unit price`} />
                        <input className={cn("input input-sm", amountFlagged && "input-flagged")} value={item.amount} onChange={(e) => updateLine(item.key, "amount", e.target.value)} inputMode="decimal" aria-label={`Line ${index + 1} amount`} />
                        <button type="button" className="icon-btn" onClick={() => removeLine(item.key)} aria-label={`Remove line ${index + 1}`} title="Remove line item"><IconTrash size={15} /></button>
                      </div>
                    );
                  })}
                </div>
              )}
              <button type="button" className="btn btn-secondary btn-sm" onClick={addLine} style={{ marginTop: 10 }}><IconPlus size={15} /> Add line item</button>

              <div className="section-label">Totals</div>
              <div className="totals-grid">
                <label className="field">
                  <span className="label">Subtotal</span>
                  <input className={cn("input", isFieldFlagged(displayedFlags, "subtotal") && "input-flagged")} value={fields.subtotal} onChange={(e) => updateField("subtotal", e.target.value)} inputMode="decimal" aria-label="Subtotal" />
                </label>
                <label className="field">
                  <span className="label">Discount</span>
                  <input className={cn("input", isFieldFlagged(displayedFlags, "discount") && "input-flagged")} value={fields.discount} onChange={(e) => updateField("discount", e.target.value)} inputMode="decimal" aria-label="Discount" />
                </label>
                <label className="field">
                  <span className="label">Tax</span>
                  <input className={cn("input", isFieldFlagged(displayedFlags, "tax") && "input-flagged")} value={fields.tax} onChange={(e) => updateField("tax", e.target.value)} inputMode="decimal" aria-label="Tax" />
                  {isFieldFlagged(displayedFlags, "tax") ? <span className="field-hint">Low confidence — confirm the tax</span> : null}
                </label>
                <label className="field">
                  <span className="label">Total</span>
                  <input className={cn("input", isFieldFlagged(displayedFlags, "total") && "input-flagged")} value={fields.total} onChange={(e) => updateField("total", e.target.value)} inputMode="decimal" aria-label="Total" />
                  {isFieldFlagged(displayedFlags, "total") ? <span className="field-hint">Totals do not add up</span> : null}
                </label>
              </div>

              <div className="section-label">Review note</div>
              <label className="field">
                <span className="label">Note for the audit trail (optional)</span>
                <textarea className="textarea" value={note} onChange={(e) => { setEdited(true); setNote(e.target.value); setSaveError(null); }} placeholder="e.g. Checked tax against the printed invoice — correct." aria-label="Reviewer note" maxLength={1000} />
              </label>

              {saveError ? <div className="alert alert-danger" role="alert" style={{ marginTop: 14 }}><IconAlert size={17} /><span>{saveError}</span></div> : null}

              <div className="action-bar">
                <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                  {saving ? <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Saving review…</> : reviewed ? "Save changes again" : "Save corrections"}
                </button>
                <button type="button" className="btn btn-secondary" onClick={resetForm} disabled={saving || (!edited && !saveError)}>Reset</button>
                <span className="small muted" style={{ marginLeft: "auto" }}>Nothing is final until you save.</span>
              </div>
            </div>
          </form>

          <div className="card">
            <div className="card-header">
              <span className="card-title">Validation checks</span>
              <span className="small muted">{allChecks.filter((c) => c.passed).length} of {allChecks.length} passing</span>
            </div>
            <div className="card-pad" style={{ paddingTop: 14, paddingBottom: 16 }}>
              <div className="check-list">
                {allChecks.map((check, index) => (
                  <div className="check-item" key={`${check.code}-${index}`}>
                    <span className={cn("check-icon", check.passed ? "ok" : "fail")}>{check.passed ? <IconCheck size={11} /> : <IconX size={11} />}</span>
                    <span>{check.message}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {toast ? (
        <div className={cn("toast", toast.kind === "error" && "error")} role="status">
          {toast.kind === "success" ? <IconCheck size={17} /> : <IconAlert size={17} />}
          <span>{toast.text}</span>
        </div>
      ) : null}
    </>
  );
}

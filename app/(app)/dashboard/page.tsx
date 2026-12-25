"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { IconAlert, IconArrowRight, IconChat, IconFile, IconUpload } from "@/components/Icons";
import { StatusBadge } from "@/components/StatusBadge";
import { formatBytes, formatDateTime, formatMoney, isDemoMode } from "@/lib/format";
import { listInvoices } from "@/lib/invoices";
import type { InvoiceRecord } from "@/lib/types";

export default function DashboardPage() {
  const demo = isDemoMode();
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setInvoices(await listInvoices());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load invoices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const needsReview = invoices.filter((inv) => inv.status === "needs_review").length;
  const reviewed = invoices.filter((inv) => inv.status === "reviewed").length;
  const confidences = invoices.map((inv) => inv.ocr_confidence).filter((v): v is number => typeof v === "number");
  const avgConfidence = confidences.length ? `${(confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1)}%` : "—";

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p>{demo ? "You are in the public demo. This workspace starts with one sample invoice so you can try the full review flow." : "Invoices from your extraction API, newest first."}</p>
        </div>
        <div className="row">
          <Link href="/chat" className="btn btn-secondary"><IconChat size={16} /> Ask documents</Link>
          <Link href="/upload" className="btn btn-primary"><IconUpload size={16} /> Upload invoice</Link>
        </div>
      </div>

      {demo ? (
        <div className="demo-banner">
          <span className="dot" /> <strong>Demo mode</strong> — sample invoice and four sample policy documents only. No real data is uploaded or stored.
        </div>
      ) : null}

      <div className="stat-grid">
        <div className="card stat-card">
          <div className="stat-label">Needs review</div>
          <div className="stat-value" style={{ color: needsReview > 0 ? "var(--warn)" : undefined }}>{loading ? "…" : needsReview}</div>
          <div className="stat-sub">{needsReview > 0 ? "Flagged fields waiting for a human" : "Nothing waiting on you"}</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Reviewed</div>
          <div className="stat-value">{loading ? "…" : reviewed}</div>
          <div className="stat-sub">Corrections saved as the final record</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Avg. OCR confidence</div>
          <div className="stat-value">{loading ? "…" : avgConfidence}</div>
          <div className="stat-sub">Mean Tesseract word confidence</div>
        </div>
      </div>

      {error ? (
        <div className="alert alert-danger" role="alert" style={{ marginBottom: 18 }}>
          <IconAlert size={17} /> <span className="grow">{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setLoading(true); void load(); }}>Retry</button>
        </div>
      ) : null}

      <div className="card">
        <div className="card-header">
          <span className="card-title">Invoices</span>
          <span className="small muted">{demo ? "1 sample document" : `${invoices.length} loaded`}</span>
        </div>
        {loading ? (
          <div className="card-pad row muted"><span className="spinner" /> Loading invoices…</div>
        ) : invoices.length === 0 ? (
          <div className="center-state" style={{ margin: "20px auto" }}>
            <div className="file-icon" style={{ width: 48, height: 48, margin: "0 auto" }}><IconFile size={22} /></div>
            <h2>No invoices yet</h2>
            <p className="muted" style={{ marginBottom: 18 }}>Upload an invoice or receipt to extract structured data and review it side by side with the original.</p>
            <Link href="/upload" className="btn btn-primary"><IconUpload size={16} /> Upload your first invoice</Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Vendor</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Uploaded</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const extraction = inv.reviewed_extraction ?? inv.extraction;
                  const flags = inv.flagged_fields ?? [];
                  return (
                    <tr key={inv.id}>
                      <td>
                        <div className="file-cell">
                          <span className="file-icon"><IconFile size={18} /></span>
                          <div>
                            <div style={{ fontWeight: 700 }}>{inv.filename}</div>
                            <div className="small muted">{formatBytes(inv.size_bytes)} · {inv.id}</div>
                          </div>
                        </div>
                      </td>
                      <td>{extraction?.vendor_name || <span className="muted">—</span>}</td>
                      <td style={{ fontWeight: 700 }}>{extraction ? formatMoney(extraction.total, extraction.currency) : <span className="muted">—</span>}</td>
                      <td>
                        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                          <StatusBadge status={inv.status} />
                          {flags.length > 0 && inv.status !== "reviewed" ? <span className="pill" style={{ background: "var(--warn-soft)", color: "var(--warn)", borderColor: "var(--warn-line)" }}>{flags.length} flag{flags.length === 1 ? "" : "s"}</span> : null}
                        </div>
                      </td>
                      <td className="small muted">{formatDateTime(inv.created_at)}</td>
                      <td style={{ textAlign: "right" }}>
                        <Link href={`/invoices/${inv.id}`} className={`btn btn-sm ${inv.status === "needs_review" ? "btn-primary" : "btn-secondary"}`}>
                          {inv.status === "reviewed" ? "View" : inv.status === "needs_review" ? "Review" : "Open"} <IconArrowRight size={14} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="quick-grid">
        <div className="card quick-card">
          <span className="quick-icon indigo"><IconUpload size={20} /></span>
          <div className="grow">
            <h3 style={{ fontSize: 16, marginBottom: 4 }}>Extract a new invoice</h3>
            <p className="muted small" style={{ marginBottom: 10 }}>
              Upload a PDF, PNG or JPEG. The pipeline runs OCR, asks the LLM for schema-validated JSON, then checks totals, dates and confidence.
            </p>
            <Link href="/upload" className="btn btn-secondary btn-sm">Go to upload <IconArrowRight size={14} /></Link>
          </div>
        </div>
        <div className="card quick-card">
          <span className="quick-icon teal"><IconChat size={20} /></span>
          <div className="grow">
            <h3 style={{ fontSize: 16, marginBottom: 4 }}>Ask the policy documents</h3>
            <p className="muted small" style={{ marginBottom: 10 }}>
              Hybrid retrieval finds the right page, answers stream in, and every [n] citation opens the exact passage. Unanswerable questions are refused.
            </p>
            <Link href="/chat" className="btn btn-secondary btn-sm">Open document chat <IconArrowRight size={14} /></Link>
          </div>
        </div>
      </div>
    </>
  );
}

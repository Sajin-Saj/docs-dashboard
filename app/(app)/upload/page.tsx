"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type DragEvent, type ChangeEvent } from "react";
import { IconAlert, IconArrowRight, IconCheck, IconFile, IconUpload } from "@/components/Icons";
import { StatusBadge } from "@/components/StatusBadge";
import { cn, flagLabel, formatBytes, formatMoney, isDemoMode, isTerminalStatus } from "@/lib/format";
import { createInvoice, getInvoice } from "@/lib/invoices";
import type { InvoiceRecord } from "@/lib/types";

const DEMO = isDemoMode();

const STAGES = [
  { title: "Queued", desc: "File stored and job accepted" },
  { title: "OCR & preprocessing", desc: "Tesseract text extraction with word confidence" },
  { title: "LLM extraction", desc: "JSON validated against the invoice schema" },
  { title: "Validation checks", desc: "Totals, dates, line amounts, field confidence" },
  { title: "Ready for review", desc: "Flagged or clean — a human makes the final call" },
];

function stageFor(record: InvoiceRecord | null): number {
  if (!record) return 0;
  if (record.status === "failed") return -1;
  if (isTerminalStatus(record.status)) return 4;
  if (record.status === "queued") return 0;
  if (record.progress < 40) return 1;
  if (record.progress < 75) return 2;
  return 3;
}

export default function UploadPage() {
  const router = useRouter();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<"idle" | "starting" | "polling" | "done">("idle");
  const [jobId, setJobId] = useState<string | null>(null);
  const [record, setRecord] = useState<InvoiceRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const stoppedRef = useRef(false);

  const reset = useCallback(() => {
    stoppedRef.current = true;
    setPhase("idle");
    setJobId(null);
    setRecord(null);
    setError(null);
    setSelectedFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const start = useCallback(async (file: File | null) => {
    setError(null);
    setRecord(null);
    if (!DEMO && !file) {
      setError("Choose an invoice file first (PDF, PNG, JPEG, TIFF or WebP).");
      return;
    }
    if (file && file.size > 10 * 1024 * 1024) {
      setError("That file is larger than 10 MB. Choose a smaller invoice.");
      return;
    }
    setPhase("starting");
    try {
      const job = await createInvoice(file);
      stoppedRef.current = false;
      setJobId(job.id);
      setPhase("polling");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
      setPhase("idle");
    }
  }, []);

  // Poll job status until it reaches a terminal state.
  useEffect(() => {
    if (phase !== "polling" || !jobId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const rec = await getInvoice(jobId);
        if (cancelled || stoppedRef.current) return;
        setRecord(rec);
        if (isTerminalStatus(rec.status)) {
          setPhase("done");
          return;
        }
        timer = setTimeout(tick, DEMO ? 350 : 1200);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not check the job status.");
        setPhase("idle");
      }
    };
    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [phase, jobId]);

  // When extraction finishes, open the review screen automatically.
  useEffect(() => {
    if (phase !== "done" || !record) return;
    if (record.status === "needs_review" || record.status === "completed") {
      const timer = setTimeout(() => router.push(`/invoices/${record.id}`), DEMO ? 1200 : 700);
      return () => clearTimeout(timer);
    }
  }, [phase, record, router]);

  function handleFile(file: File | null) {
    if (!file) return;
    setError(null);
    setSelectedFile(file);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    handleFile(event.dataTransfer.files?.[0] ?? null);
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    handleFile(event.target.files?.[0] ?? null);
  }

  const busy = phase === "starting" || phase === "polling";
  const stage = stageFor(record);
  const extraction = record?.extraction;
  const flags = record?.flagged_fields ?? [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Upload invoice</h1>
          <p>Upload a PDF or receipt photo. The job runs asynchronously — OCR, LLM extraction and validation checks — and this page follows its live status.</p>
        </div>
        <Link href="/dashboard" className="btn btn-secondary btn-sm">← Back to dashboard</Link>
      </div>

      <div className="upload-grid">
        <div className="stack">
          <div className="card card-pad">
            {DEMO ? (
              <div className="demo-banner" style={{ marginBottom: 18 }}>
                <span className="dot" /> <strong>Demo mode</strong> — the sample invoice is used for every extraction. You can still pick a file to see it appear here.
              </div>
            ) : null}

            <label
              className={cn("dropzone", dragging && "drag")}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <span className="dropzone-icon"><IconUpload size={22} /></span>
              <strong>{selectedFile ? "Choose a different file" : "Drag & drop an invoice here"}</strong>
              <span className="muted small">or click to browse · PDF, PNG, JPEG, TIFF or WebP · max 10 MB</span>
              <input ref={inputRef} type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp,application/pdf,image/png,image/jpeg,image/tiff,image/webp" onChange={onPick} />
            </label>

            {selectedFile ? (
              <div className="chosen-file">
                <IconFile size={17} />
                <span className="grow"><strong>{selectedFile.name}</strong> · {formatBytes(selectedFile.size)}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSelectedFile(null); if (inputRef.current) inputRef.current.value = ""; }}>Remove</button>
              </div>
            ) : null}

            {DEMO ? <div className="upload-divider">or try it instantly</div> : null}

            <div className="row" style={{ marginTop: DEMO ? 0 : 16, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => void start(selectedFile)} disabled={busy}>
                <IconUpload size={17} /> {phase === "starting" ? "Uploading…" : DEMO ? (selectedFile ? "Extract (demo sample data)" : "Use sample invoice") : "Upload & extract"}
              </button>
              {phase !== "idle" ? (
                <button type="button" className="btn btn-secondary" onClick={reset} disabled={phase === "starting"}>Start over</button>
              ) : null}
              {DEMO && selectedFile ? (
                <button type="button" className="btn btn-ghost" onClick={() => { setSelectedFile(null); void start(null); }} disabled={busy}>Use the sample invoice instead</button>
              ) : null}
            </div>
            {DEMO && selectedFile ? <p className="small muted" style={{ marginTop: 10 }}>Demo mode only simulates extraction; the sample invoice data is shown for review.</p> : null}

            {error ? <div className="alert alert-danger" role="alert" style={{ marginTop: 16 }}><IconAlert size={17} /><span>{error}</span></div> : null}

            {phase !== "idle" && (jobId || phase === "starting") ? (
              <div style={{ marginTop: 24, borderTop: "1px solid var(--line)", paddingTop: 20 }}>
                <div className="row-between" style={{ marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>Extraction job {record ? <StatusBadge status={record.status} /> : <span className="badge badge-info">Uploading</span>}</div>
                    <div className="small muted mono">{jobId ? `job ${jobId}` : "creating job…"}</div>
                  </div>
                  {record?.processing_ms ? <span className="pill">{(record.processing_ms / 1000).toFixed(2)} s in pipeline</span> : null}
                </div>

                {record?.status !== "failed" ? (
                  <>
                    <div className="progress" aria-label="Job progress">
                      <div className={cn("progress-bar", record?.status === "queued" && "indeterminate")} style={{ width: `${record?.progress ?? 8}%` }} />
                    </div>
                    <div className="small muted" style={{ marginBottom: 16 }}>{record ? `${record.progress}% · ${record.status === "queued" ? "waiting for a worker" : isTerminalStatus(record.status) ? "job finished" : "worker is running the pipeline"}` : "Sending file…"}</div>
                  </>
                ) : null}

                {record?.status === "failed" ? (
                  <div className="alert alert-danger" role="alert">
                    <IconAlert size={17} />
                    <div>
                      <strong>Extraction failed{record.error_code ? ` (${record.error_code})` : ""}.</strong>
                      <div>{record.error_message || "The worker could not process this file."}</div>
                    </div>
                  </div>
                ) : (
                  <div className="steps">
                    {STAGES.map((s, index) => {
                      const state = index < stage ? "done" : index === stage && phase !== "done" ? "active" : index === stage && phase === "done" ? "done" : "";
                      return (
                        <div key={s.title} className={cn("step", state)}>
                          <span className="step-dot">{index < stage || (index === stage && phase === "done") ? <IconCheck size={13} /> : index + 1}</span>
                          <div>
                            <div className="step-title">{s.title}</div>
                            <div className="step-desc">{s.desc}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {record && isTerminalStatus(record.status) && record.status !== "failed" && extraction ? (
                  <div style={{ marginTop: 18 }}>
                    <div className="job-summary">
                      <div className="job-kv"><div className="k">Vendor</div><div className="v" title={extraction.vendor_name ?? ""}>{extraction.vendor_name ?? "—"}</div></div>
                      <div className="job-kv"><div className="k">Total</div><div className="v">{formatMoney(extraction.total, extraction.currency)}</div></div>
                      <div className="job-kv"><div className="k">Flags</div><div className="v">{flags.length === 0 ? "None — clean" : flags.map(flagLabel).join(", ")}</div></div>
                    </div>
                    {flags.length > 0 ? (
                      <div className="alert alert-warning" style={{ marginTop: 12 }}>
                        <IconAlert size={17} /> <span><strong>{flags.length} field{flags.length === 1 ? "" : "s"} need a human check</strong> ({flags.map(flagLabel).join(", ")}). Opening the side-by-side review…</span>
                      </div>
                    ) : (
                      <div className="alert alert-success" style={{ marginTop: 12 }}>
                        <IconCheck size={17} /> <span>Extraction passed every check. Opening the review to confirm…</span>
                      </div>
                    )}
                    <div className="row" style={{ marginTop: 14 }}>
                      <Link href={`/invoices/${record.id}`} className="btn btn-primary">Open review now <IconArrowRight size={16} /></Link>
                      <button type="button" className="btn btn-secondary" onClick={reset}>Upload another</button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="stack">
          <div className="card card-pad">
            <h2 style={{ fontSize: 17, marginBottom: 14 }}>What happens to your invoice</h2>
            <div className="how-list">
              <div className="how-item"><span className="n">1</span><div><strong>Stored &amp; queued.</strong> The API validates the file by magic bytes and size, stores it in S3-compatible storage and enqueues a Celery job.</div></div>
              <div className="how-item"><span className="n">2</span><div><strong>OCR.</strong> The worker preprocesses the image and runs Tesseract (English + Korean) for text and per-word confidence.</div></div>
              <div className="how-item"><span className="n">3</span><div><strong>LLM extraction.</strong> The OCR text goes to an LLM in JSON mode; the reply is validated against the invoice schema, with one repair attempt.</div></div>
              <div className="how-item"><span className="n">4</span><div><strong>Deterministic checks.</strong> Totals, subtotal, line amounts, date parsing and confidence thresholds are verified in code — not by the model.</div></div>
              <div className="how-item"><span className="n">5</span><div><strong>Human review.</strong> You see the original next to every field, fix anything flagged, and save — that saved version becomes the reviewed record.</div></div>
            </div>
          </div>
          <div className="card card-pad">
            <h3 style={{ fontSize: 15, marginBottom: 8 }}>Good to know</h3>
            <ul className="small muted" style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
              <li>If OCR or the LLM is unsure, the job still completes — it is marked <strong>needs review</strong> with the exact flagged fields.</li>
              <li>Nothing becomes final until a person saves the review.</li>
              <li>Supported: PDF (first 3 pages), PNG, JPEG, TIFF, WebP up to 10 MB.</li>
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}

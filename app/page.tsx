import Link from "next/link";
import { IconArrowRight, IconCheck, IconFile, IconLogo } from "@/components/Icons";
import { isDemoMode } from "@/lib/format";

export default function LandingPage() {
  const demo = isDemoMode();
  return (
    <div className="landing">
      <header className="landing-nav">
        <Link href="/" className="brand">
          <span className="brand-mark"><IconLogo size={17} /></span>
          <span>LedgerLens</span>
        </Link>
        <div className="links">
          {demo ? <span className="badge badge-purple">Public demo</span> : <span className="badge badge-success">Live mode</span>}
          <Link href="/login" className="btn btn-secondary btn-sm">Sign in</Link>
        </div>
      </header>

      <section className="hero">
        <div>
          <span className="eyebrow">Invoice extraction · Document Q&amp;A</span>
          <h1>Review invoices in seconds. <span className="grad-text">Ask your documents anything.</span></h1>
          <p className="lead">
            LedgerLens is the web app on top of two backend APIs. Upload an invoice and watch it move from OCR
            to validated JSON, correct flagged fields side by side with the original document, then ask your
            policy documents questions and click any citation to see the page it came from.
          </p>
          <div className="hero-cta">
            <Link href="/login" className="btn btn-primary btn-lg">
              Try the public demo <IconArrowRight size={17} />
            </Link>
            <a href="#how" className="btn btn-secondary btn-lg">How it works</a>
          </div>
          <p className="hero-note">No signup and no backend needed: the demo signs in with a click and uses one sample invoice plus four sample policy PDFs.</p>
        </div>
        <div className="hero-visual">
          <div className="hero-doc">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/demo/invoice_0000.png" alt="Sample invoice document" />
          </div>
          <div className="float-card fc1"><span className="dot" /> Validation: totals add up</div>
          <div className="float-card fc2"><span className="dot" /> 1 field flagged · tax confidence</div>
          <div className="float-card fc3"><span className="dot" /> “24 days of annual leave” [1]</div>
        </div>
      </section>

      <section id="how" className="features">
        <div className="feature-card">
          <span className="feature-num">1</span>
          <h3>Upload &amp; watch it run</h3>
          <p>Drop a PDF or receipt photo and follow the job move through queued → OCR → LLM extraction → validation checks, with live progress from the extraction API.</p>
        </div>
        <div className="feature-card">
          <span className="feature-num">2</span>
          <h3>Review side by side</h3>
          <p>The source document stays on the left while every extracted field is editable on the right. Flagged fields are highlighted and totals are re-checked as you type.</p>
        </div>
        <div className="feature-card">
          <span className="feature-num">3</span>
          <h3>Cited answers, or a refusal</h3>
          <p>Ask questions in plain English. Answers stream in with [n] citations that open the exact source passage; questions the documents cannot answer get an honest “I don’t know”.</p>
        </div>
      </section>

      <div className="landing-footer">
        <p>
          <IconFile size={14} /> Demo data is synthetic. Stack: Next.js (App Router) · React · TypeScript · a thin Node BFF to
          FastAPI services for invoice extraction and hybrid RAG with pgvector.
        </p>
      </div>
    </div>
  );
}

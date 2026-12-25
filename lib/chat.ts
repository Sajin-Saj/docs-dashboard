import { DEMO_PAGES } from "./demo-data";
import { isDemoMode } from "./format";
import type { ChatEvent, Citation, Source } from "./types";

export const REFUSAL_TEXT = "I don't know based on the provided documents.";

const STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "do", "does", "did", "how", "what", "when", "where", "who", "which", "why",
  "of", "to", "in", "on", "for", "and", "or", "my", "i", "we", "can", "could", "should", "with", "by", "from", "at", "as",
  "be", "it", "this", "that", "these", "those", "if", "after", "before", "many", "much", "long", "there", "their", "they",
  "you", "your", "me", "am", "have", "has", "had", "per", "are",
]);

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

function contentTokenSet(text: string): Set<string> {
  return new Set(words(text).filter((w) => w.length > 1 && !STOPWORDS.has(w)));
}

function overlapCount(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const t of a) if (b.has(t)) n += 1;
  return n;
}

export type DemoAnswer = {
  answer: string;
  sources: Source[];
  citations: Citation[];
  refused: boolean;
  grounded: boolean;
  reason: string | null;
};

/**
 * Deterministic extractive demo answerer over the built-in sample documents. Mirrors the askdocs-rag
 * mock provider: pick the page whose content tokens overlap the question (>= 50%), then its best sentence,
 * and cite it as [1]. If nothing clears the bar, refuse instead of guessing.
 */
export function buildDemoAnswer(question: string): DemoAnswer {
  const qTokens = contentTokenSet(question);
  if (qTokens.size === 0) {
    return { answer: REFUSAL_TEXT, sources: [], citations: [], refused: true, grounded: false, reason: "no_relevant_context" };
  }
  const scored = DEMO_PAGES.map((page, index) => {
    const pTokens = contentTokenSet(page.content);
    const overlap = overlapCount(qTokens, pTokens);
    return { page, index, ratio: overlap / qTokens.size };
  }).filter((x) => x.ratio > 0.6);
  if (scored.length === 0) {
    return { answer: REFUSAL_TEXT, sources: [], citations: [], refused: true, grounded: false, reason: "no_relevant_context" };
  }
  scored.sort((a, b) => b.ratio - a.ratio || a.index - b.index);
  const best = scored[0];
  const sentences = best.page.content.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 5);
  let chosen = "";
  let bestSentenceOverlap = -1;
  for (const sentence of sentences) {
    const overlap = overlapCount(qTokens, contentTokenSet(sentence));
    if (overlap > bestSentenceOverlap) {
      bestSentenceOverlap = overlap;
      chosen = sentence;
    }
  }
  if (!chosen) chosen = best.page.content.slice(0, 260);
  if (!/[.!?]$/.test(chosen)) chosen += ".";
  const source: Source = {
    index: 1, title: best.page.title, page: best.page.page, snippet: best.page.content, score: Math.round(best.ratio * 100) / 100,
  };
  return {
    answer: `${chosen} [1]`,
    sources: [source],
    citations: [{ index: 1, title: best.page.title, page: best.page.page }],
    refused: false,
    grounded: true,
    reason: null,
  };
}

export function splitForStreaming(text: string, groupSize = 3): string[] {
  const tokens = text.match(/\S+\s*/g) ?? [];
  const pieces: string[] = [];
  for (let i = 0; i < tokens.length; i += groupSize) pieces.push(tokens.slice(i, i + groupSize).join(""));
  return pieces.length ? pieces : [text];
}

/** Parse one SSE block ("event: token\ndata: {...}") into an event name + JSON payload. */
export function parseSseBlock(block: string): { event: string; data: Record<string, unknown> } | null {
  let event = "message";
  const dataLines: string[] = [];
  for (const rawLine of block.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
  }
  if (dataLines.length === 0) return null;
  try {
    const parsed = JSON.parse(dataLines.join("\n"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return { event, data: parsed as Record<string, unknown> };
    return null;
  } catch {
    return null;
  }
}

export function sseToChatEvent(event: string, data: Record<string, unknown>): ChatEvent | null {
  if (event === "sources" && Array.isArray(data.sources)) {
    return {
      type: "sources", sources: data.sources as Source[],
      retrieval_ms: typeof data.retrieval_ms === "number" ? data.retrieval_ms : undefined,
      rerank_used: typeof data.rerank_used === "boolean" ? data.rerank_used : undefined,
    };
  }
  if (event === "token" && typeof data.token === "string") return { type: "token", token: data.token };
  if (event === "done" && typeof data.answer === "string") {
    return {
      type: "done", answer: data.answer, citations: Array.isArray(data.citations) ? (data.citations as Citation[]) : [],
      grounded: Boolean(data.grounded), refused: Boolean(data.refused), insufficient_context: Boolean(data.insufficient_context),
      reason: typeof data.reason === "string" || data.reason === null ? (data.reason as string | null) : null,
      latency_ms: typeof data.latency_ms === "number" ? data.latency_ms : 0,
    };
  }
  if (event === "error") {
    return { type: "error", message: typeof data.message === "string" ? data.message : "The answer service returned an error." };
  }
  return null;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Unified chat stream. Demo mode runs locally against the built-in documents; live mode consumes
 * the SSE stream from /api/chat (which proxies askdocs-rag's /api/v1/ask).
 */
export async function streamChat(question: string, onEvent: (event: ChatEvent) => void, options: { signal?: AbortSignal } = {}): Promise<void> {
  if (isDemoMode()) {
    const result = buildDemoAnswer(question);
    onEvent({ type: "sources", sources: result.sources, rerank_used: false });
    await sleep(120);
    for (const piece of splitForStreaming(result.answer)) {
      if (options.signal?.aborted) return;
      onEvent({ type: "token", token: piece });
      await sleep(28);
    }
    onEvent({
      type: "done", answer: result.answer, citations: result.citations, grounded: result.grounded,
      refused: result.refused, insufficient_context: result.refused, reason: result.reason, latency_ms: 420,
    });
    return;
  }

  let response: Response;
  try {
    response = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }), signal: options.signal,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") return;
    onEvent({ type: "error", message: "Could not reach the chat service. Check your connection and try again." });
    return;
  }
  if (!response.ok || !response.body) {
    let message = `Chat service returned HTTP ${response.status}.`;
    try {
      const body = await response.json();
      if (typeof body?.detail === "string") message = body.detail;
    } catch {
      // ignore non-JSON error bodies
    }
    onEvent({ type: "error", message });
    return;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        const parsed = parseSseBlock(block);
        if (!parsed) continue;
        const mapped = sseToChatEvent(parsed.event, parsed.data);
        if (mapped) onEvent(mapped);
      }
    }
    if (buffer.trim()) {
      const parsed = parseSseBlock(buffer);
      if (parsed) {
        const mapped = sseToChatEvent(parsed.event, parsed.data);
        if (mapped) onEvent(mapped);
      }
    }
  } catch (err) {
    if ((err as Error).name === "AbortError") return;
    onEvent({ type: "error", message: "The answer stream was interrupted. Please try again." });
  }
}

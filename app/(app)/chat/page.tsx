"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { IconAlert, IconChat, IconSend, IconSpark } from "@/components/Icons";
import { streamChat } from "@/lib/chat";
import { DEMO_QUESTIONS } from "@/lib/demo-data";
import { cn, isDemoMode } from "@/lib/format";
import type { Citation, Source } from "@/lib/types";

const DEMO = isDemoMode();

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  citations?: Citation[];
  streaming?: boolean;
  refused?: boolean;
  grounded?: boolean;
  error?: string | null;
  latencyMs?: number | null;
  question?: string;
};

const INTRO: ChatMessage = {
  id: "intro",
  role: "assistant",
  content:
    "Hi! I'm your document assistant. Ask a question about the policy documents and I'll answer with page-level citations. Try one of the suggestions below — or ask something the documents don't cover to see me refuse.",
  sources: [],
  citations: [],
};

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([INTRO]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [selected, setSelected] = useState<{ messageId: string; index: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const send = useCallback(async (raw: string) => {
    const question = raw.trim();
    if (!question || streaming) return;
    setInput("");
    setStreaming(true);
    const stamp = Date.now();
    const userId = `u-${stamp}`;
    const assistantId = `a-${stamp + 1}`;
    setSelected(null);
    setMessages((prev) => [
      ...prev,
      { id: userId, role: "user", content: question },
      { id: assistantId, role: "assistant", content: "", sources: [], citations: [], streaming: true, question },
    ]);
    const controller = new AbortController();
    abortRef.current = controller;
    await streamChat(
      question,
      (event) => {
        setMessages((prev) => prev.map((m) => {
          if (m.id !== assistantId) return m;
          if (event.type === "sources") return { ...m, sources: event.sources, retrievalMs: event.retrieval_ms ?? null };
          if (event.type === "token") return { ...m, content: m.content + event.token };
          if (event.type === "done") {
            return {
              ...m, content: event.answer, citations: event.citations, refused: event.refused, grounded: event.grounded,
              streaming: false, latencyMs: event.latency_ms, error: null,
            };
          }
          if (event.type === "error") return { ...m, streaming: false, error: event.message };
          return m;
        }));
      },
      { signal: controller.signal },
    );
    setMessages((prev) => prev.map((m) => (m.id === assistantId && m.streaming
      ? { ...m, streaming: false, error: m.error ?? (controller.signal.aborted ? null : "The stream ended before an answer arrived. Please try again.") }
      : m)));
    setStreaming(false);
  }, [streaming]);

  const retry = useCallback((message: ChatMessage) => {
    if (!message.question || streaming) return;
    setMessages((prev) => prev.filter((m) => m.id !== message.id));
    void send(message.question);
  }, [send, streaming]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(input);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send(input);
    }
  }

  function clearChat() {
    abortRef.current?.abort();
    setStreaming(false);
    setMessages([INTRO]);
    setSelected(null);
    setInput("");
  }

  const hasUserMessage = messages.some((m) => m.role === "user");

  // The most recent assistant message that has retrieved sources drives the sidebar.
  const sourcesMessage = useMemo(
    () => [...messages].reverse().find((m) => m.role === "assistant" && (m.sources?.length ?? 0) > 0),
    [messages],
  );
  const latestAssistant = useMemo(() => [...messages].reverse().find((m) => m.role === "assistant" && m.id !== "intro"), [messages]);
  const refusedWithNoSources = Boolean(latestAssistant && latestAssistant.refused && (latestAssistant.sources?.length ?? 0) === 0);
  const activeSourceIndex = selected?.index ?? sourcesMessage?.sources?.[0]?.index ?? null;

  function selectSource(messageId: string, index: number) {
    setSelected({ messageId, index });
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ask your documents</h1>
          <p>Answers are grounded in retrieved passages and cite the page they came from. If the documents don&apos;t contain the answer, the assistant says so instead of guessing.</p>
        </div>
        <span className="badge badge-purple badge-no-dot">{DEMO ? "Demo · 4 sample policy documents" : "Live · askdocs-rag"}</span>
      </div>

      <div className="chat-layout">
        {/* ------------------------------ chat column ------------------------------ */}
        <div className="card chat-card">
          <div className="chat-head">
            <div className="row">
              <span className="quick-icon indigo" style={{ width: 34, height: 34, borderRadius: 10 }}><IconChat size={18} /></span>
              <div>
                <div style={{ fontWeight: 700 }}>Document assistant</div>
                <div className="small muted">{DEMO ? "Hybrid search over built-in sample docs · page citations" : "Hybrid retrieval + reranking from askdocs-rag · streamed over SSE"}</div>
              </div>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearChat}>Clear chat</button>
          </div>

          <div className="messages" ref={scrollRef} aria-live="polite">
            {messages.map((message) => {
              const isUser = message.role === "user";
              const done = !message.streaming && !message.error;
              const activeIndex = selected?.messageId === message.id ? selected.index : null;
              const parts = message.content.split(/(\[\d+\])/g);
              return (
                <div key={message.id} className={cn("msg", isUser && "user")}>
                  <span className={cn("msg-avatar", isUser ? "user" : "bot")}>{isUser ? "You" : "AI"}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className={cn("bubble", isUser ? "user" : "assistant")}>
                      {message.error ? (
                        <div>
                          <div className="row" style={{ color: "var(--danger)", fontWeight: 700, marginBottom: 4 }}><IconAlert size={16} /> Couldn&apos;t get an answer</div>
                          <div className="small" style={{ marginBottom: 10 }}>{message.error}</div>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => retry(message)}>Try again</button>
                        </div>
                      ) : message.content === "" && message.streaming ? (
                        <span className="typing" aria-label="Thinking"><span /><span /><span /></span>
                      ) : isUser ? (
                        message.content
                      ) : (
                        parts.map((part, i) => {
                          const match = part.match(/^\[(\d+)\]$/);
                          if (!match) return <span key={i}>{part}</span>;
                          const idx = Number(match[1]);
                          return (
                            <button
                              key={i}
                              type="button"
                              className={cn("cite-link", activeIndex === idx && "active")}
                              onClick={() => selectSource(message.id, idx)}
                              title={activeIndex === idx ? "Showing this source" : `Show source ${idx}`}
                              aria-label={`Show source ${idx}`}
                            >
                              [{idx}]
                            </button>
                          );
                        })
                      )}
                    </div>
                    {!isUser && message.id !== "intro" && !message.error ? (
                      <div className="msg-meta">
                        {message.streaming ? <span>Streaming…</span> : null}
                        {done && message.refused ? <span className="badge badge-warning">Not found in the provided documents</span> : null}
                        {done && !message.refused && (message.citations?.length ?? 0) > 0 ? <span className="pill green">{message.citations!.length} citation{message.citations!.length === 1 ? "" : "s"}</span> : null}
                        {done && message.grounded ? <span className="pill">Grounded</span> : null}
                        {done && typeof message.latencyMs === "number" ? <span>{message.latencyMs} ms</span> : null}
                        {done && !message.refused && (message.citations?.length ?? 0) === 0 && (message.sources?.length ?? 0) > 0 ? <span className="pill">No citation in answer</span> : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {!hasUserMessage ? (
            <div className="suggestions" aria-label="Suggested questions">
              {DEMO_QUESTIONS.map((q) => (
                <button key={q} type="button" className="suggestion" onClick={() => void send(q)} disabled={streaming}>{q}</button>
              ))}
            </div>
          ) : null}

          <form className="composer" onSubmit={onSubmit}>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask about the documents…  (e.g. What is the hotel limit for international travel?)"
              rows={1}
              aria-label="Ask a question"
              disabled={streaming}
            />
            <button type="submit" className="btn btn-primary" disabled={streaming || !input.trim()} aria-label="Send question">
              <IconSend size={16} /> Send
            </button>
          </form>
        </div>

        {/* ------------------------------ sources column ------------------------------ */}
        <aside className="card side-panel" aria-label="Sources">
          <div className="card-header">
            <div>
              <span className="card-title">Sources</span>
              <div className="small muted">{sourcesMessage?.sources?.length ? `${sourcesMessage.sources.length} passage${sourcesMessage.sources.length === 1 ? "" : "s"} retrieved` : "Cited passages appear here"}</div>
            </div>
            <IconSpark size={18} />
          </div>
          {sourcesMessage?.sources?.length ? (
            <div className="source-list">
              {sourcesMessage.sources.map((source) => {
                const isSelected = activeSourceIndex === source.index;
                const cited = (sourcesMessage.citations ?? []).some((c) => c.index === source.index);
                return (
                  <div
                    key={`${sourcesMessage.id}-${source.index}`}
                    className={cn("source-card", isSelected && "selected")}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectSource(sourcesMessage.id, source.index)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectSource(sourcesMessage.id, source.index); } }}
                    aria-pressed={isSelected}
                  >
                    <div className="source-card-top">
                      <span className="source-idx">{source.index}</span>
                      <span className="source-title">{source.title}</span>
                      <span className="source-page">p. {source.page}</span>
                    </div>
                    <div className="source-snippet">{source.snippet}</div>
                    <div className="source-foot">
                      {cited ? <span className="pill green">Cited in answer</span> : <span className="pill">Retrieved context</span>}
                      <span className="pill">score {source.score.toFixed(2)}</span>
                      {isSelected ? <span className="pill">Viewing</span> : null}
                    </div>
                  </div>
                );
              })}
              <p className="small muted" style={{ padding: "2px 4px 4px" }}>
                Click a <span className="cite-link" aria-hidden="true">[n]</span> marker in the answer to jump to its source. Citations point to the document title and page number.
              </p>
            </div>
          ) : refusedWithNoSources ? (
            <div className="card-pad">
              <div className="alert alert-warning">
                <IconAlert size={17} />
                <span><strong>No sources passed the relevance check.</strong> The assistant refused rather than answering from general knowledge.</span>
              </div>
              <p className="small muted" style={{ marginTop: 12 }}>
                This is the intended behaviour: if a relevant passage exists but the model still can&apos;t find the answer, the answer itself will say &ldquo;I don&apos;t know based on the provided documents.&rdquo;
              </p>
            </div>
          ) : (
            <div className="card-pad">
              <p className="muted small">
                {latestAssistant?.streaming
                  ? "Retrieving passages…"
                  : "Ask a question and the passages retrieved for the answer will be listed here, with the page each one came from."}
              </p>
              <div className="how-list" style={{ marginTop: 16 }}>
                <div className="how-item"><span className="n">1</span><div><strong>Hybrid retrieval.</strong> Vector similarity plus full-text search, fused into one ranked list.</div></div>
                <div className="how-item"><span className="n">2</span><div><strong>Reranking.</strong> A cross-encoder scores each candidate and drops weak matches before the LLM sees them.</div></div>
                <div className="how-item"><span className="n">3</span><div><strong>Cited answer.</strong> The model may only use the numbered passages and must cite them as [1], [2]…</div></div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

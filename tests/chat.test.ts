import { describe, expect, it } from "vitest";
import { REFUSAL_TEXT, buildDemoAnswer, parseSseBlock, splitForStreaming, sseToChatEvent, streamChat } from "@/lib/chat";
import type { ChatEvent } from "@/lib/types";

describe("demo document answerer", () => {
  it("answers annual leave with a page citation", () => {
    const res = buildDemoAnswer("How many days of paid annual leave do full-time employees receive?");
    expect(res.refused).toBe(false);
    expect(res.answer).toContain("24 days");
    expect(res.answer).toContain("[1]");
    expect(res.citations[0]).toMatchObject({ index: 1, title: "Employee Handbook 2026", page: 2 });
    expect(res.sources[0].snippet).toContain("24 days");
  });

  it("answers the international hotel limit from the expense policy", () => {
    const res = buildDemoAnswer("What is the hotel limit per night for international travel?");
    expect(res.answer).toContain("180 US dollars");
    expect(res.citations[0]).toMatchObject({ title: "Expense and Travel Policy 2026", page: 2 });
  });

  it("answers the security incident reporting window", () => {
    const res = buildDemoAnswer("Within how many hours must a suspected security incident be reported?");
    expect(res.answer).toContain("1 hour");
    expect(res.citations[0]).toMatchObject({ title: "IT Security Policy 2026", page: 3 });
  });

  it("refuses questions that are not covered", () => {
    for (const q of ["What is the stock option vesting schedule?", "What is the company 401k matching contribution?", "Can customers pay with cryptocurrency?"]) {
      const res = buildDemoAnswer(q);
      expect(res.refused).toBe(true);
      expect(res.answer).toBe(REFUSAL_TEXT);
      expect(res.sources).toEqual([]);
      expect(res.grounded).toBe(false);
    }
  });

  it("refuses empty or stopword-only input", () => {
    expect(buildDemoAnswer("the and of").refused).toBe(true);
    expect(buildDemoAnswer("").refused).toBe(true);
  });

  it("splits streaming text without losing characters", () => {
    const text = "Full-time employees receive 24 days of paid annual leave each year. [1]";
    const pieces = splitForStreaming(text, 3);
    expect(pieces.join("")).toBe(text);
    expect(pieces.length).toBeGreaterThan(2);
  });
});

describe("SSE parsing", () => {
  it("parses named events with JSON data", () => {
    const block = 'event: token\ndata: {"token":"Hello "}';
    expect(parseSseBlock(block)).toEqual({ event: "token", data: { token: "Hello " } });
    expect(parseSseBlock("event: ping")).toBeNull();
    expect(parseSseBlock("event: bad\ndata: not-json")).toBeNull();
  });

  it("maps askdocs events to typed chat events", () => {
    expect(sseToChatEvent("sources", { sources: [{ index: 1, title: "Doc", page: 2, snippet: "x", score: 1.2 }], rerank_used: true })).toMatchObject({ type: "sources", rerank_used: true });
    expect(sseToChatEvent("token", { token: "hi" })).toEqual({ type: "token", token: "hi" });
    expect(sseToChatEvent("done", { answer: "a [1]", citations: [{ index: 1, title: "Doc", page: 2 }], grounded: true, refused: false, insufficient_context: false, reason: null, latency_ms: 42 })).toMatchObject({ type: "done", answer: "a [1]", refused: false, latency_ms: 42 });
    expect(sseToChatEvent("error", { message: "boom" })).toEqual({ type: "error", message: "boom" });
    expect(sseToChatEvent("unknown", {})).toBeNull();
  });
});

describe("streamChat in demo mode", () => {
  it("emits sources, streamed tokens, then a final done event", async () => {
    const events: ChatEvent[] = [];
    await streamChat("What is the hotel limit per night for international travel?", (e) => events.push(e));
    expect(events[0].type).toBe("sources");
    expect(events[events.length - 1].type).toBe("done");
    const tokens = events.filter((e): e is Extract<ChatEvent, { type: "token" }> => e.type === "token").map((e) => e.token).join("");
    const done = events[events.length - 1] as Extract<ChatEvent, { type: "done" }>;
    expect(tokens).toBe(done.answer);
    expect(done.answer).toContain("180 US dollars");
    expect(done.citations).toHaveLength(1);
    expect(done.refused).toBe(false);
  });

  it("emits a refusal for an unanswerable question", async () => {
    const events: ChatEvent[] = [];
    await streamChat("What is the stock option vesting schedule?", (e) => events.push(e));
    const done = events[events.length - 1] as Extract<ChatEvent, { type: "done" }>;
    expect(done.refused).toBe(true);
    expect(done.answer).toBe(REFUSAL_TEXT);
    expect(done.citations).toEqual([]);
  });
});

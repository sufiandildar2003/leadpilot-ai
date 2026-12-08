import { afterEach, describe, expect, it, vi } from "vitest";
import { readNdjson } from "@/lib/client/ndjson";
import { mergeToolCallDeltas, streamChat, type ToolCall } from "@/lib/llm/openai";
import { parseSSE } from "@/lib/llm/sse";

function streamOf(...parts: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const p of parts) controller.enqueue(encoder.encode(p));
      controller.close();
    },
  });
}

async function collect<T>(gen: AsyncGenerator<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of gen) out.push(item);
  return out;
}

describe("parseSSE", () => {
  it("parses events split across network chunks and stops at [DONE]", async () => {
    const events = await collect(
      parseSSE(streamOf('data: {"a":', "1}\n\ndata: {\"a\":2}\n", "\ndata: [DONE]\n\n", 'data: {"a":3}\n\n')),
    );
    expect(events).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it("ignores comments and keep-alive lines", async () => {
    const events = await collect(parseSSE(streamOf(": ping\n\ndata: {\"ok\":true}\n\n")));
    expect(events).toEqual([{ ok: true }]);
  });
});

describe("mergeToolCallDeltas", () => {
  it("joins tool-call fragments by index", () => {
    const acc: ToolCall[] = [];
    mergeToolCallDeltas(acc, [{ index: 0, id: "call_1", function: { name: "save_", arguments: '{"na' } }]);
    mergeToolCallDeltas(acc, [{ index: 0, function: { name: "lead", arguments: 'me":"Sara"}' } }]);
    expect(acc[0]).toEqual({
      id: "call_1",
      type: "function",
      function: { name: "save_lead", arguments: '{"name":"Sara"}' },
    });
  });
});

describe("streamChat", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("streams text deltas and returns accumulated tool calls", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":" there"}}]}\n\n',
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"c1","function":{"name":"save_lead","arguments":"{}"}}]}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"tool_calls"}]}\n\n',
      "data: [DONE]\n\n",
    ];
    const fetchMock = vi.fn(async () => new Response(streamOf(...sse), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const events = await collect(
      streamChat({ apiKey: "k", baseUrl: "https://llm.test/v1", model: "m" }, [{ role: "user", content: "hi" }]),
    );

    expect(events.filter((e) => e.type === "text").map((e) => (e as { delta: string }).delta)).toEqual([
      "Hello",
      " there",
    ]);
    const done = events.at(-1);
    expect(done).toEqual({
      type: "done",
      finishReason: "tool_calls",
      text: "Hello there",
      toolCalls: [{ id: "c1", type: "function", function: { name: "save_lead", arguments: "{}" } }],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to the backup model when the primary model is retired", async () => {
    const models: string[] = [];
    const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
      const model = JSON.parse(init.body).model as string;
      models.push(model);
      if (model === "old-model") return new Response("model_not_found", { status: 404 });
      return new Response(streamOf('data: {"choices":[{"delta":{"content":"ok"}}]}\n\n', "data: [DONE]\n\n"), {
        status: 200,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const events = await collect(
      streamChat(
        { apiKey: "k", baseUrl: "https://llm.test/v1", model: "old-model", fallbackModel: "new-model" },
        [{ role: "user", content: "hi" }],
      ),
    );
    expect(models).toEqual(["old-model", "new-model"]);
    expect(events.at(-1)).toMatchObject({ type: "done", text: "ok" });
  });

  it("throws a readable error when the API fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("bad key", { status: 401 })));
    await expect(
      collect(streamChat({ apiKey: "k", baseUrl: "https://llm.test/v1", model: "m" }, [])),
    ).rejects.toThrow("LLM request failed (401)");
  });
});

describe("readNdjson", () => {
  it("parses newline-delimited events split across chunks", async () => {
    const events = await collect(readNdjson(streamOf('{"type":"te', 'xt","delta":"a"}\n{"type":"done"}')));
    expect(events).toEqual([{ type: "text", delta: "a" }, { type: "done" }]);
  });
});

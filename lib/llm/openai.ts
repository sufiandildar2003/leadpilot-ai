import { parseSSE } from "./sse";

/**
 * Minimal streaming client for any OpenAI-compatible Chat Completions API
 * (OpenAI, Groq, OpenRouter, Together, local Ollama...). No SDK needed.
 */

export type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; content: string; tool_call_id: string };

export type ToolDefinition = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export type StreamEvent =
  | { type: "text"; delta: string }
  | { type: "done"; finishReason: string | null; toolCalls: ToolCall[]; text: string };

type CompletionChunk = {
  choices?: Array<{
    delta?: {
      content?: string | null;
      tool_calls?: Array<{
        index: number;
        id?: string;
        function?: { name?: string; arguments?: string };
      }>;
    };
    finish_reason?: string | null;
  }>;
};

export type LLMConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
  /** Used automatically if the primary model is retired, renamed or overloaded. */
  fallbackModel?: string;
};

export function getLLMConfig(env: Record<string, string | undefined> = process.env): LLMConfig | null {
  const apiKey = env.LLM_API_KEY;
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl: (env.LLM_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
    model: env.LLM_MODEL || "llama-3.3-70b-versatile",
    fallbackModel: env.LLM_FALLBACK_MODEL || undefined,
  };
}

/** Errors worth retrying on another model: unknown/retired model, overload, rate limit, outage. */
export function shouldFallback(status: number): boolean {
  return status === 400 || status === 404 || status === 410 || status === 429 || status >= 500;
}

async function postCompletion(
  config: LLMConfig,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<Response> {
  const send = (model: string) =>
    fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({ ...body, model }),
      signal,
    });

  let res = await send(config.model);
  if (!res.ok && config.fallbackModel && config.fallbackModel !== config.model && shouldFallback(res.status)) {
    console.warn(`[llm] ${config.model} failed with ${res.status}; retrying with ${config.fallbackModel}`);
    res = await send(config.fallbackModel);
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`LLM request failed (${res.status}): ${detail.slice(0, 300)}`);
  }
  return res;
}

/** Non-streaming completion, used for background analysis such as trend reports. */
export async function completeChat(
  config: LLMConfig,
  messages: ChatMessage[],
  opts: { maxTokens?: number; temperature?: number } = {},
  signal?: AbortSignal,
): Promise<string> {
  const res = await postCompletion(
    config,
    { messages, temperature: opts.temperature ?? 0.2, max_tokens: opts.maxTokens ?? 900, stream: false },
    signal,
  );
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string | null } }> };
  return data.choices?.[0]?.message?.content ?? "";
}

/** Accumulates streamed tool-call fragments (they arrive split by index). */
export function mergeToolCallDeltas(
  acc: ToolCall[],
  deltas: NonNullable<NonNullable<NonNullable<CompletionChunk["choices"]>[number]["delta"]>["tool_calls"]>,
): ToolCall[] {
  for (const d of deltas) {
    const existing = acc[d.index] ?? { id: "", type: "function" as const, function: { name: "", arguments: "" } };
    if (d.id) existing.id = d.id;
    if (d.function?.name) existing.function.name += d.function.name;
    if (d.function?.arguments) existing.function.arguments += d.function.arguments;
    acc[d.index] = existing;
  }
  return acc;
}

export async function* streamChat(
  config: LLMConfig,
  messages: ChatMessage[],
  tools: ToolDefinition[] = [],
  signal?: AbortSignal,
): AsyncGenerator<StreamEvent> {
  const res = await postCompletion(
    config,
    {
      messages,
      tools: tools.length ? tools : undefined,
      tool_choice: tools.length ? "auto" : undefined,
      temperature: 0.3,
      max_tokens: 600,
      stream: true,
    },
    signal,
  );
  if (!res.body) throw new Error("LLM response had no body");

  let text = "";
  let finishReason: string | null = null;
  const toolCalls: ToolCall[] = [];

  for await (const chunk of parseSSE<CompletionChunk>(res.body)) {
    const choice = chunk.choices?.[0];
    if (!choice) continue;
    const delta = choice.delta;
    if (delta?.content) {
      text += delta.content;
      yield { type: "text", delta: delta.content };
    }
    if (delta?.tool_calls) mergeToolCallDeltas(toolCalls, delta.tool_calls);
    if (choice.finish_reason) finishReason = choice.finish_reason;
  }

  yield { type: "done", finishReason, toolCalls: toolCalls.filter(Boolean), text };
}

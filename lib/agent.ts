import type { ChatEvent, ClientMessage } from "./events";
import { retrieve } from "./kb";
import { dispatchLead } from "./leads/dispatch";
import { leadSchema, saveLeadToolParameters } from "./leads/schema";
import { scoreLead } from "./leads/score";
import { streamChat, type ChatMessage, type LLMConfig, type ToolCall, type ToolDefinition } from "./llm/openai";
import { buildSystemPrompt } from "./prompt";
import type { Tenant } from "./tenant/types";

const TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "save_lead",
      description:
        "Save a qualified sales lead once the visitor has shared at least their name, work email and need. Only call this once per visitor.",
      parameters: saveLeadToolParameters,
    },
  },
];

const MAX_STEPS = 3;

/**
 * Runs one assistant turn: retrieve context -> stream the model -> execute
 * tool calls -> let the model confirm. Yields events for the browser.
 */
export async function* runAgent(
  tenant: Tenant,
  history: ClientMessage[],
  config: LLMConfig,
  signal?: AbortSignal,
): AsyncGenerator<ChatEvent> {
  const lastUser = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  // Use the last few turns for retrieval so follow-ups like "how much is it?" still match.
  const retrievalQuery = history
    .filter((m) => m.role === "user")
    .slice(-3)
    .map((m) => m.content)
    .join(" ");
  const context = retrieve(tenant, retrievalQuery || lastUser, 3);

  if (context.length) {
    yield {
      type: "sources",
      sources: context.map((c, i) => ({ n: i + 1, id: c.id, title: c.title })),
    };
  }

  const messages: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt(tenant, context) },
    ...history.map((m) => ({ role: m.role, content: m.content }) as ChatMessage),
  ];

  for (let step = 0; step < MAX_STEPS; step++) {
    let toolCalls: ToolCall[] = [];
    let text = "";

    for await (const event of streamChat(config, messages, TOOLS, signal)) {
      if (event.type === "text") {
        yield { type: "text", delta: event.delta };
      } else {
        toolCalls = event.toolCalls;
        text = event.text;
      }
    }

    if (!toolCalls.length) return;

    messages.push({ role: "assistant", content: text || null, tool_calls: toolCalls });
    for (const call of toolCalls) {
      const { event, result } = await executeTool(tenant, call);
      if (event) yield event;
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
}

async function executeTool(tenant: Tenant, call: ToolCall): Promise<{ event?: ChatEvent; result: unknown }> {
  if (call.function.name !== "save_lead") {
    return { result: { ok: false, error: `Unknown tool ${call.function.name}` } };
  }

  let args: unknown;
  try {
    args = JSON.parse(call.function.arguments || "{}");
  } catch {
    return { result: { ok: false, error: "Arguments were not valid JSON" } };
  }

  const parsed = leadSchema.safeParse(args);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    return {
      event: { type: "lead", status: "invalid", issues },
      result: { ok: false, issues, hint: "Ask the visitor to correct these details, then call save_lead again." },
    };
  }

  const lead = scoreLead(parsed.data, { id: tenant.id, name: tenant.name });
  const delivery = await dispatchLead(lead);
  return {
    event: { type: "lead", status: "saved", tier: lead.tier },
    result: { ok: true, tier: lead.tier, delivery },
  };
}

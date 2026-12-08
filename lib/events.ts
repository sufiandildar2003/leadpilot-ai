/** Events streamed from /api/chat to the browser as newline-delimited JSON. */
export type ChatEvent =
  | { type: "meta"; mode: "live" | "demo" }
  | { type: "sources"; sources: Array<{ n: number; id: string; title: string }> }
  | { type: "text"; delta: string }
  | { type: "lead"; status: "saved"; tier: "hot" | "warm" | "cold" }
  | { type: "lead"; status: "invalid"; issues: string[] }
  | { type: "error"; message: string }
  | { type: "done" };

export type ClientMessage = { role: "user" | "assistant"; content: string };

export function encodeEvent(event: ChatEvent): string {
  return JSON.stringify(event) + "\n";
}

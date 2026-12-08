import type { ConversationEvent } from "./types";

const MAX_EVENTS_PER_TENANT = 5000;

/** Storage is an interface, so a database can replace it later without touching analytics. */
export interface EventStore {
  add(event: ConversationEvent): Promise<void>;
  list(tenantId: string): Promise<ConversationEvent[]>;
}

/** Default for local development. Data resets when the server restarts. */
export class MemoryStore implements EventStore {
  private readonly data = new Map<string, ConversationEvent[]>();

  async add(event: ConversationEvent) {
    const list = this.data.get(event.tenantId) ?? [];
    list.push(event);
    if (list.length > MAX_EVENTS_PER_TENANT) list.splice(0, list.length - MAX_EVENTS_PER_TENANT);
    this.data.set(event.tenantId, list);
  }

  async list(tenantId: string) {
    return [...(this.data.get(tenantId) ?? [])];
  }
}

/** Upstash Redis over its REST API (free tier, works on Vercel). No SDK needed. */
export class UpstashStore implements EventStore {
  constructor(
    private readonly url: string,
    private readonly token: string,
  ) {}

  private async command(args: (string | number)[]) {
    const res = await fetch(this.url.replace(/\/$/, ""), {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Upstash error ${res.status}`);
    return ((await res.json()) as { result: unknown }).result;
  }

  private key(tenantId: string) {
    return `leadpilot:events:${tenantId}`;
  }

  async add(event: ConversationEvent) {
    await this.command(["LPUSH", this.key(event.tenantId), JSON.stringify(event)]);
    await this.command(["LTRIM", this.key(event.tenantId), 0, MAX_EVENTS_PER_TENANT - 1]);
  }

  async list(tenantId: string) {
    const rows = (await this.command(["LRANGE", this.key(tenantId), 0, -1])) as string[] | null;
    return (rows ?? []).flatMap((row) => {
      try {
        return [JSON.parse(row) as ConversationEvent];
      } catch {
        return [];
      }
    });
  }
}

const globalStore = globalThis as unknown as { __leadpilotStore?: EventStore };

export function getStore(env: Record<string, string | undefined> = process.env): EventStore {
  if (!globalStore.__leadpilotStore) {
    globalStore.__leadpilotStore =
      env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
        ? new UpstashStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN)
        : new MemoryStore();
  }
  return globalStore.__leadpilotStore;
}

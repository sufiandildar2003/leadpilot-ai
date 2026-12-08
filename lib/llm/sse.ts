/**
 * Parses a Server-Sent Events byte stream (as returned by OpenAI-compatible
 * chat completion APIs with `stream: true`) into JSON payloads.
 * Handles events split across network chunks and stops at `data: [DONE]`.
 */
export async function* parseSSE<T = unknown>(
  stream: ReadableStream<Uint8Array>,
): AsyncGenerator<T> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let boundary: number;
      while ((boundary = buffer.search(/\r?\n\r?\n/)) !== -1) {
        const rawEvent = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary).replace(/^\r?\n\r?\n/, "");
        const payload = extractData(rawEvent);
        if (payload === null) continue;
        if (payload === "[DONE]") return;
        yield JSON.parse(payload) as T;
      }
    }
    const tail = extractData(buffer);
    if (tail && tail !== "[DONE]") yield JSON.parse(tail) as T;
  } finally {
    reader.releaseLock();
  }
}

function extractData(rawEvent: string): string | null {
  const lines = rawEvent
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart());
  return lines.length ? lines.join("\n") : null;
}

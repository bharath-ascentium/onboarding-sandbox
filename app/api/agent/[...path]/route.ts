import { reply, type ToolResult } from "@/main/aiWidget/fakeAgent";
import { isLocalMode } from "@/main/services/local/localMode";

const WAIT_MS = 30_000;

/** Form requests that the widget hasn't answered yet */
const waiting = new Map<string, (result: ToolResult) => void>();

function waitForResult(id: string): Promise<ToolResult> {
  return new Promise((resolve) => {
    const finish = (result: ToolResult) => {
      clearTimeout(timer);
      waiting.delete(id);
      resolve(result);
    };
    const timer = setTimeout(() => finish({ id, error: "no answer" }), WAIT_MS);
    waiting.set(id, finish);
  });
}

function streamReply(message: string): Response {
  const events = reply(message, waitForResult);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async pull(controller) {
      const { done, value } = await events.next();
      if (done) return controller.close();
      const { type, ...data } = value;
      controller.enqueue(
        encoder.encode(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)
      );
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}

/** A fake agent server for the chat widget. Doesn't exist outside local mode. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  if (!isLocalMode()) return new Response(null, { status: 404 });

  const [root, sessionId, action] = (await params).path;
  if (root !== "sessions") return new Response(null, { status: 404 });
  if (!sessionId) return Response.json({ sessionId: crypto.randomUUID() });

  switch (action) {
    case "files":
      // The file is received and dropped
      await request.arrayBuffer();
      return Response.json({ fileId: crypto.randomUUID() });
    case "messages": {
      const body = await request.json().catch(() => null);
      return streamReply(String(body?.message ?? ""));
    }
    case "tool-results": {
      const result = (await request.json().catch(() => null)) as ToolResult | null;
      if (result) waiting.get(result.id)?.(result);
      return new Response(null, { status: 204 });
    }
    case "cancel":
      return new Response(null, { status: 204 });
    default:
      return new Response(null, { status: 404 });
  }
}

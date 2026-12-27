import type { BridgeLogEntry } from "@/main/formBridge/bridgeLog";
import { isLocalMode } from "@/main/services/local/localMode";

const MAX_LENGTH = 300;
const COLORS: Record<string, string> = {
  OK: "\x1b[32m",
  FAIL: "\x1b[31m",
  DEMO: "\x1b[35m",
};
const DEFAULT_COLOR = "\x1b[36m";
const RESET = "\x1b[0m";

const toText = (value: unknown) =>
  String(value ?? "")
    // Control characters could fake extra log lines
    .replace(/[\x00-\x1f\x7f-\x9f]/g, " ")
    .slice(0, MAX_LENGTH);

/** Prints form bridge activity in the terminal. Doesn't exist outside local mode. */
export async function POST(request: Request) {
  if (!isLocalMode()) return new Response(null, { status: 404 });

  const entry = (await request.json().catch(() => null)) as
    | Partial<BridgeLogEntry>
    | null;
  if (!entry) return new Response(null, { status: 400 });

  const event = toText(entry.event);
  const time = new Date().toLocaleTimeString("en-GB");
  const color = COLORS[event] ?? DEFAULT_COLOR;
  console.log(
    `${color}[BRIDGE ${time}] ${event.padEnd(10)}${RESET} ${toText(entry.detail)}`
  );
  return new Response(null, { status: 204 });
}

/**
 * Sends bridge activity to the terminal running the app. Local mode only.
 * Field names and outcomes only. Never pass an answer to this function.
 */
export interface BridgeLogEntry {
  event: string;
  detail: string;
}

const isLocal = process.env.NEXT_PUBLIC_APP_MODE === "local";

let queue: Promise<unknown> = Promise.resolve();

export function bridgeLog(event: string, detail = ""): void {
  if (!isLocal) return;
  const entry: BridgeLogEntry = { event, detail };
  // One at a time, so the lines appear in the order things happened
  queue = queue.then(() =>
    fetch("/api/v1/bridge-log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    }).catch(() => undefined)
  );
}

/** Shortens item ids: directorDetails.XR1OsJ….fullName */
export const shortPath = (path: string): string =>
  path.replace(/[A-Za-z0-9]{20,}/g, (id) => `${id.slice(0, 6)}…`);

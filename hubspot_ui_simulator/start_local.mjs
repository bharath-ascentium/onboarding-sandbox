/** Starts the onboarding app and the HubSpot simulator together. */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { connect } from "node:net";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const NEXT_CLI = fileURLToPath(
  new URL("../node_modules/next/dist/bin/next", import.meta.url)
);
const SIMULATOR = fileURLToPath(new URL("./server.mjs", import.meta.url));

if (!existsSync(new URL("../.env.local", import.meta.url))) {
  console.error(
    "Missing .env.local. See hubspot_ui_simulator/README.md, step 1."
  );
  process.exit(1);
}

const isPortInUse = (port) =>
  new Promise((resolve) => {
    const socket = connect(port, "127.0.0.1");
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });

for (const port of [3000, 4000]) {
  if (await isPortInUse(port)) {
    console.error(
      `Port ${port} is already in use. Stop what is running there (Ctrl+C in its terminal), then try again.`
    );
    process.exit(1);
  }
}

const run = (args) =>
  spawn(process.execPath, args, {
    cwd: ROOT,
    stdio: "inherit",
    env: {
      ...process.env,
      APP_MODE: "local",
      NEXT_PUBLIC_FORM_BRIDGE: "on",
      NEXT_PUBLIC_AI_WIDGET: "on",
    },
  });

// The app calls itself on port 3000, so the port can't change.
// 127.0.0.1 keeps it off the network: its API has no login.
const children = [
  run([NEXT_CLI, "dev", "--turbopack", "-p", "3000", "-H", "127.0.0.1"]),
  run([SIMULATOR]),
];

let isStopping = false;
function stopAll(exitCode) {
  if (isStopping) return;
  isStopping = true;
  children.forEach((child) => child.kill("SIGTERM"));
  process.exitCode = exitCode;
}

children.forEach((child) => child.on("exit", (code) => stopAll(code ?? 0)));
process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

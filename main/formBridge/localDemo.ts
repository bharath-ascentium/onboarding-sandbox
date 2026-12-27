import { bridgeLog } from "./bridgeLog";
import type { FieldResult, FieldUpdate } from "./contract";

/**
 * Plays the widget and the agent with scripted, made-up replies.
 * Run bridgeDemo() in the browser console and watch the terminal.
 * Local mode only.
 */
declare global {
  interface Window {
    bridgeDemo?: () => Promise<string>;
  }
}

const SOURCE = "demo-passport.pdf p1";
const SAVE_WAIT_MS = 4000;

const withSource = (values: Record<string, unknown>): FieldUpdate[] =>
  Object.entries(values).map(([path, value]) => ({
    path,
    value,
    source: SOURCE,
  }));

async function runDemo(savedFormUrl: string): Promise<string> {
  const bridge = window.__ascentiumBridge;
  if (!bridge) return "The bridge isn't open. Enter your email on the form first.";

  const step = (text: string) => bridgeLog("DEMO", text);
  const filled: FieldResult[] = [];
  const send = async (updates: FieldUpdate[]) => {
    const results = await bridge.setValues(updates);
    filled.push(...results.filter(({ ok }) => ok));
    return results;
  };

  step("1. Widget found the bridge and asks which fields exist");
  const schema = bridge.getSchema();

  step('2. User says "fill this from my passport", widget reads the form');
  const values = bridge.getValues() as { capacity?: string[] };

  step("3. Agent replies with values. The passport number is wrong on purpose");
  const passport = "residencyIdentification.passport.passportNumber";
  await send([
    ...(values.capacity?.length ? [] : withSource({ capacity: ["Director"] })),
    ...withSource({
      agentFullName: "Demo Person",
      agentNationality: "Malaysian",
      [passport]: "!!",
    }),
  ]);

  step("4. Agent reads the error and corrects the passport number");
  await send(withSource({ [passport]: "A1234567" }));

  if (schema["directorDetails[]"]) {
    step("5. Agent adds a director. The date format is wrong on purpose");
    const { path, results } = await bridge.addItem(
      "directorDetails",
      {
        fullName: "Demo Director",
        relationship: "Director",
        dateOfBirth: "12/05/1990",
      },
      SOURCE
    );
    filled.push(...results.filter(({ ok }) => ok));
    if (path) {
      step("6. Agent corrects the date of birth");
      await send(withSource({ [`${path}.dateOfBirth`]: "1990-05-12" }));
    }
  } else {
    step("5. No director step: this form was sent without Prelim KYC");
  }

  step("7. Waiting for the form's own autosave, then checking the database");
  await new Promise((resolve) => setTimeout(resolve, SAVE_WAIT_MS));
  const saved = await fetch(savedFormUrl).then((response) => response.json());
  const savedCount = filled.filter(({ path }) => {
    let savedValue: unknown = saved;
    for (const key of path.split(".")) {
      savedValue = Array.isArray(savedValue)
        ? savedValue.find((item) => item?.id === key)
        : (savedValue as Record<string, unknown> | undefined)?.[key];
    }
    return JSON.stringify(savedValue) === JSON.stringify(bridge.getValues(path));
  }).length;
  const summary = `${savedCount} of ${filled.length} filled values are in the database`;
  bridgeLog(savedCount === filled.length ? "OK" : "FAIL", summary);
  return summary;
}

export function installLocalDemo(savedFormUrl: string): void {
  window.bridgeDemo = () => runDemo(savedFormUrl);
}

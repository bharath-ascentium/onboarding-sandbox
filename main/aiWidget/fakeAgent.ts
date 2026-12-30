/**
 * Stands in for the agent server until there is a real one. It isn't AI: it asks
 * the widget for the form and lists what it received. It stores and logs nothing.
 */
export type ToolResult = { id: string; result?: unknown; error?: string };
export type AgentEvent = { type: string } & Record<string, unknown>;

interface FormReply {
  step: string;
  values: Record<string, unknown>;
  fields: Record<string, { label: string }>;
}

/** Words in a message that ask for one section of the form */
const SECTIONS: Record<string, string> = {
  "part a": "pre-deal-closing",
  "company details": "post-deal-closing",
  "connected parties": "individual-information",
  documentation: "structure-documentation",
};

function toText(value: unknown): string {
  if (value === true) return "Yes";
  if (value === false) return "No";
  if (value === null || value === undefined) return "";
  if (typeof value !== "object") return String(value);
  // A file has a name. For an address or a list, show every part
  const parts = "name" in value ? [value.name] : Object.values(value);
  return parts.map(toText).filter(Boolean).join(", ");
}

/** The answer at a path. "directors[].fullName" gives the name in each row */
function readAnswer(values: unknown, path: string): string {
  let found: unknown[] = [values];
  for (const part of path.split(".")) {
    found = found.map(
      (value) =>
        (value as Record<string, unknown> | undefined)?.[part.replace("[]", "")]
    );
    if (part.endsWith("[]")) found = found.flat();
  }
  return toText(found);
}

function describeForm({ step, values, fields }: FormReply): string {
  const answers = Object.entries(fields)
    // Skip a list itself, because its fields follow
    .filter(([path]) => !path.endsWith("[]"))
    .map(([path, { label }]) => ({ label, answer: readAnswer(values, path) }));
  const filled = answers.filter(({ answer }) => answer);
  const empty = answers.length - filled.length;

  return [
    `I read your form just now. You are on step: ${step}`,
    "",
    ...filled.map(({ label, answer }) => `${label}: ${answer}`),
    "",
    `${empty} other ${empty === 1 ? "question is" : "questions are"} empty or not shown.`,
  ].join("\n");
}

export async function* reply(
  message: string,
  waitForResult: (id: string) => Promise<ToolResult>
): AsyncGenerator<AgentEvent> {
  const text = message.toLowerCase();
  const section = Object.entries(SECTIONS).find(([words]) =>
    text.includes(words)
  )?.[1];
  yield { type: "status", state: "thinking" };

  if (!section && !text.includes("form")) {
    yield {
      type: "text_delta",
      text: "I'm a test agent, not AI. Send \"check my form\", or name a section such as \"company details\".",
    };
  } else {
    const id = crypto.randomUUID();
    // Start waiting first, because the answer can come back right away
    const waiting = waitForResult(id);
    yield {
      type: "tool_call",
      id,
      name: "getForm",
      args: section ? { section } : {},
    };
    const { result, error } = await waiting;
    yield {
      type: "text_delta",
      text: result
        ? describeForm(result as FormReply)
        : `I couldn't read the form: ${error ?? "no answer"}`,
    };
  }
  yield { type: "done" };
}

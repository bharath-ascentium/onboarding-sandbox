import { POST } from "@/app/api/agent/[...path]/route";

const call = (path: string, body: unknown = {}) =>
  POST(
    new Request(`http://localhost/api/agent/${path}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ path: path.split("/") }) }
  );

/** Sends a message and answers the agent's request for the form, like the widget does */
async function chat(message: string, answer: Record<string, unknown> = {}) {
  const response = await call("sessions/s1/messages", { messageId: "m1", message, attachments: [] });
  const reader = response.body!.getReader();
  let text = "";
  let toolCall: { id: string; name: string; args: unknown } | undefined;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return { text, toolCall };
    const [, event, data] = /^event: (.+)\ndata: (.+)\n\n$/.exec(new TextDecoder().decode(value))!;
    if (event === "text_delta") text += JSON.parse(data).text;
    if (event === "tool_call") {
      toolCall = JSON.parse(data);
      const sent = await call("sessions/s1/tool-results", { id: toolCall!.id, ...answer });
      expect(sent.status).toBe(204);
    }
  }
}

const form = {
  step: "post-deal-closing",
  values: {
    tradingNames: "Sample",
    registeredOfficeAddress: { country: "Singapore", addressLine1: "1 Sample Road" },
    officerDetails: [{ id: "p1", fullName: "Demo One" }, { id: "p2", fullName: "Demo Two" }],
  },
  fields: {
    tradingNames: { label: "Trading names", required: true },
    registeredOfficeAddress: { label: "Office address", required: true },
    "officerDetails[]": { label: "Parties", required: true },
    "officerDetails[].fullName": { label: "Full name", required: true },
    corporateWebsite: { label: "Website", required: false },
  },
};

describe("fake agent", () => {
  beforeEach(() => {
    process.env.APP_MODE = "local";
  });
  afterEach(() => {
    delete process.env.APP_MODE;
  });

  it("doesn't exist outside local mode", async () => {
    delete process.env.APP_MODE;
    for (const path of ["sessions", "sessions/s1/messages", "sessions/s1/tool-results"]) {
      expect((await call(path)).status).toBe(404);
    }
  });

  it("asks for the form and shows the answers it received", async () => {
    const { text, toolCall } = await chat("check my form", { result: form });
    expect(toolCall).toMatchObject({ name: "getForm", args: {} });
    expect(text).toContain("You are on step: post-deal-closing");
    expect(text).toContain("Trading names: Sample");
    expect(text).toContain("Office address: Singapore, 1 Sample Road");
    expect(text).toContain("Full name: Demo One, Demo Two");
    expect(text).toContain("1 other question is empty or not shown");
  });

  it("asks for one section when the message names it", async () => {
    const { toolCall } = await chat("Show Company Details", { result: form });
    expect(toolCall?.args).toEqual({ section: "post-deal-closing" });
  });

  it("says why when the form can't be read, and doesn't ask for it without a reason", async () => {
    expect((await chat("my form", { error: "unavailable: no form is open" })).text).toContain("no form is open");
    expect((await chat("hello")).toolCall).toBeUndefined();
  });

  it("starts a session, takes a file and refuses unknown calls", async () => {
    expect(await (await call("sessions")).json()).toEqual({ sessionId: expect.any(String) });
    expect(await (await call("sessions/s1/files")).json()).toEqual({ fileId: expect.any(String) });
    expect((await call("sessions/s1/cancel")).status).toBe(204);
    expect((await call("sessions/s1/nope")).status).toBe(404);
  });
});

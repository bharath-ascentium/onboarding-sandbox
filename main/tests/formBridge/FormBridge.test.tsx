/** @jest-environment jsdom */
import { cleanup, render, waitFor } from "@testing-library/react";
import { useEffect, useMemo, useRef, useState } from "react";
import workflow from "@/workflows/sg/incorporation-v1.json";
import { AiFieldBadge } from "@/main/formBridge/AiFieldBadge";
import { FormBridge } from "@/main/formBridge/FormBridge";
import type { FormValues } from "@/main/formBridge/schema";

let workflowState: Record<string, unknown>;
let formState: { updateFormValue: (id: string, value: unknown) => void };
jest.mock("@/main/contexts/WorkflowContext", () => ({
  useWorkflow: () => workflowState,
}));
jest.mock("@/main/contexts/FormContext", () => ({ useForm: () => formState }));

const PASSPORT = "residencyIdentification.passport.passportNumber";
const START = { id: "record-1", capacity: ["Director"] };
let screen: { form: FormValues; type: (id: string, value: unknown) => void };

/** A small form that clears the ID when nationality changes, like the real one */
function TestForm(props: {
  stageCompleted?: boolean;
  loggedEmail?: string;
  rejects?: string;
  definition?: unknown;
  screenId?: string;
  recordId?: string;
}) {
  const [answers, setFormData] = useState<FormValues>(START);
  const formData = useMemo(
    () => (props.recordId ? { ...answers, id: props.recordId } : answers),
    [answers, props.recordId]
  );
  const update = (id: string, value: unknown) =>
    setFormData((previous) => ({ ...previous, [id]: value }));

  const nationality = useRef(formData.agentNationality);
  useEffect(() => {
    if (nationality.current === formData.agentNationality) return;
    nationality.current = formData.agentNationality;
    update("residencyIdentification", {});
  }, [formData.agentNationality]);
  useEffect(() => {
    if (props.rejects && formData[props.rejects]) update(props.rejects, "");
  }, [formData, props.rejects]);

  workflowState = {
    workflowDefinition: props.definition ?? workflow,
    onboardingType: "prelim_kyc_welcome_email",
    currentStep: "pre-deal-closing",
    currentScreen: props.screenId ?? "agent-info",
    emailVerified: true,
    currentLoggedEmail: props.loggedEmail ?? "client@example.com",
    stageCompleted: props.stageCompleted ?? false,
    instanceStatus: "",
    formData,
    navigateToScreen: jest.fn(),
  };
  formState = { updateFormValue: update };
  screen = { form: formData, type: update };
  return (
    <>
      <FormBridge />
      <AiFieldBadge fieldId="agentFullName" />
    </>
  );
}

const events: [string, unknown][] = [];
const record = (event: Event) =>
  events.push([event.type.replace("ascentium:", ""), (event as CustomEvent).detail]);
const NAMES = ["bridge-ready", "bridge-gone", "field-changed"];

beforeAll(() => {
  jest.spyOn(console, "log").mockImplementation(() => undefined);
  globalThis.structuredClone ??= (value: unknown) => JSON.parse(JSON.stringify(value));
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => [{ value: "Singaporean" }, { value: "Malaysian" }],
  })) as unknown as typeof fetch;
  NAMES.forEach((name) => window.addEventListener(`ascentium:${name}`, record));
});
beforeEach(() => {
  events.splice(0);
  // act() would hold back the renders the bridge waits for
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
});
afterEach(cleanup);

const openForm = async (props = {}) => {
  const view = render(<TestForm {...props} />);
  await waitFor(() => expect(window.__ascentiumBridge).toBeDefined());
  return { view, bridge: window.__ascentiumBridge! };
};
const setValues = (values: Record<string, unknown>) =>
  window.__ascentiumBridge!.setValues(
    Object.entries(values).map(([path, value]) => ({ path, value }))
  );

it("stays closed until the email check is done", async () => {
  render(<TestForm loggedEmail="" />);
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(window.__ascentiumBridge).toBeUndefined();
});

it("fills good values, refuses bad ones, then accepts the correction", async () => {
  await openForm();
  const first = await setValues({ agentFullName: "Demo Person", [PASSPORT]: "!!" });
  expect(first.map(({ ok }) => ok)).toEqual([true, false]);
  expect(screen.form.agentFullName).toBe("Demo Person");
  expect(screen.form.residencyIdentification).toBeUndefined();

  const second = await setValues({ [PASSPORT]: "A1234567" });
  expect(second[0].ok).toBe(true);
  expect(window.__ascentiumBridge!.getValues(PASSPORT)).toBe("A1234567");
});

it("puts the ID back when a new nationality clears it", async () => {
  await openForm();
  const results = await setValues({ [PASSPORT]: "A1234567", agentNationality: "Malaysian" });
  expect(results.every(({ ok }) => ok)).toBe(true);
  expect(screen.form).toMatchObject({
    agentNationality: "Malaysian",
    residencyIdentification: { passport: { passportNumber: "A1234567" } },
  });
});

it("says so when the form doesn't keep a value", async () => {
  await openForm({ rejects: "agentFullName" });
  const [result] = await setValues({ agentFullName: "Demo Person" });
  expect(result.ok).toBe(false);
  expect(window.__ascentiumBridge!.getReviewState()).toEqual({});
});

it("signals names without values and tracks who changed what", async () => {
  const { view } = await openForm();
  await setValues({ agentFullName: "Demo Person" });
  expect(view.container.textContent).toContain("AI-filled");
  expect(events).toContainEqual(["field-changed", { path: "agentFullName", byUser: false }]);

  screen.type("agentFullName", "Typed Name");
  await waitFor(() =>
    expect(events).toContainEqual(["field-changed", { path: "agentFullName", byUser: true }])
  );
  expect(window.__ascentiumBridge!.getReviewState()).toEqual({ agentFullName: "edited" });
  await waitFor(() => expect(view.container.textContent).toBe(""));
  expect(JSON.stringify(events)).not.toMatch(/Demo Person|Typed Name/);
});

/** Continue shows another screen and loads the same form definition again */
const pressContinue = async (view: ReturnType<typeof render>, screenId: string) => {
  view.rerender(<TestForm screenId={screenId} definition={structuredClone(workflow)} />);
  await new Promise((resolve) => setTimeout(resolve, 100));
};

it("stays open on Continue, and keeps the marks on AI-filled fields", async () => {
  const { view, bridge } = await openForm();
  await setValues({ agentFullName: "Demo Person" });
  await pressContinue(view, "individual_information_screen_v1");
  expect(events.map(([name]) => name)).not.toContain("bridge-gone");
  expect(window.__ascentiumBridge).toBe(bridge);
  expect(bridge.getReviewState()).toEqual({ agentFullName: "unreviewed" });
});

it("reads the current answers from both Part A screens after Continue", async () => {
  const { view, bridge } = await openForm();
  screen.type("agentFullName", "First Name");
  await pressContinue(view, "individual_information_screen_v1");
  screen.type("directorDetails", [{ id: "item-1", fullName: "Demo Director" }]);
  await pressContinue(view, "agent_information_screen_v1");
  screen.type("agentFullName", "Latest Name");
  await waitFor(() => expect(bridge.getValues("agentFullName")).toBe("Latest Name"));
  expect(bridge.getValues()).toMatchObject({
    capacity: ["Director"],
    agentFullName: "Latest Name",
    directorDetails: [{ id: "item-1", fullName: "Demo Director" }],
  });
  expect(bridge.getContext().sectionPath).toBe("pre-deal-closing/agent_information_screen_v1");
});

it("closes and opens again for another form, without reporting its answers as changes", async () => {
  const { view, bridge } = await openForm({ recordId: "record-a" });
  expect(bridge.getContext().formId).toBe("record-a");
  events.splice(0);
  view.rerender(<TestForm recordId="record-b" />);
  await waitFor(() => expect(window.__ascentiumBridge?.getContext().formId).toBe("record-b"));
  expect(events.map(([name]) => name)).toEqual(["bridge-gone", "bridge-ready"]);
  // The old bridge can't read the new form
  expect(bridge.getValues()).toBeUndefined();
});

it("adds a director and fills it by id", async () => {
  const { bridge } = await openForm();
  const added = await bridge.addItem("directorDetails", {
    fullName: "Demo Director",
    dateOfBirth: "12/05/1990",
  });
  expect(added.results.map(({ ok }) => ok)).toEqual([true, false]);
  const [result] = await setValues({ [`${added.path}.dateOfBirth`]: "1990-05-12" });
  expect(result.ok).toBe(true);
  expect(screen.form.directorDetails).toMatchObject([
    { fullName: "Demo Director", dateOfBirth: "1990-05-12", nationality: "" },
  ]);
});

it("doesn't add rows to a Part B list", async () => {
  const { bridge } = await openForm();
  const added = await bridge.addItem("officerDetails", { fullName: "Demo Party" });
  expect(added.ok).toBe(false);
  expect(screen.form.officerDetails).toBeUndefined();
});

it("closes after submission, even for a widget still holding it", async () => {
  const { view, bridge } = await openForm();
  view.rerender(<TestForm stageCompleted />);
  await waitFor(() => expect(window.__ascentiumBridge).toBeUndefined());
  expect(events.map(([name]) => name)).toContain("bridge-gone");
  const [result] = await bridge.setValues([{ path: "agentFullName", value: "Late" }]);
  expect(result.ok).toBe(false);
  expect(bridge.getValues()).toBeUndefined();
  expect(screen.form.agentFullName).toBeUndefined();
});

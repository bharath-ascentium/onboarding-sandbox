import workflow from "@/workflows/sg/incorporation-v1.json";
import { applyUpdates, type FormRules } from "@/main/formBridge/applyUpdates";
import {
  createItem,
  getChangedPaths,
  pickValues,
  readPath,
  resolvePath,
} from "@/main/formBridge/paths";
import {
  buildAgentSchema,
  buildFieldIndex,
  type FormValues,
  type WorkflowConfig,
} from "@/main/formBridge/schema";
import { mergeSavedFormData } from "@/main/utils/mergeSavedFormData";

const index = buildFieldIndex(workflow as unknown as WorkflowConfig);
const rules: FormRules = {
  index,
  optionLists: {
    "api:fetch-countries?nationality=true": ["Singaporean", "Malaysian"],
    "api:fetch-countries": ["Singapore", "Malaysia"],
  },
  onboardingType: "prelim_kyc_welcome_email",
  isVerification: false,
};
const PASSPORT = "residencyIdentification.passport.passportNumber";
const director = (id: string): FormValues => ({
  ...createItem(index.get("directorDetails[]")![0].field, id),
  relationship: "Director",
});
const read = (form: FormValues, path: string) =>
  readPath(form, resolvePath(index, path)!);
const apply = (
  form: FormValues,
  values: Record<string, unknown>,
  extraRules: Partial<FormRules> = {}
) =>
  applyUpdates(
    Object.entries(values).map(([path, value]) => ({ path, value })),
    form,
    { ...rules, ...extraRules }
  );

beforeAll(() => {
  // The shared validator logs values while it works
  jest.spyOn(console, "log").mockImplementation(() => undefined);
});

describe("schema", () => {
  it("lists Part A fields with their rules", () => {
    const schema = buildAgentSchema(index, rules.optionLists, rules.onboardingType);
    expect(schema.agentFullName).toMatchObject({ type: "text", required: true, writable: true });
    expect(schema["directorDetails[].dateOfBirth"].format).toBe("YYYY-MM-DD");
    expect(schema["directorDetails[].gender"].options).toEqual(["Male", "Female"]);
    expect(schema[PASSPORT].pattern).toBe("^[A-Z0-9]{6,9}$");
    expect(schema.shareholders).toBeUndefined();
  });

  it("marks fields the assistant must not fill", () => {
    const schema = buildAgentSchema(index, rules.optionLists, rules.onboardingType);
    expect(schema.uen.writable).toBe(false);
    expect(schema.acraFetchedKeys.writable).toBe(false);
    expect(schema.proposedNames.writable).toBe(false);
  });

  it("names every step that shows a question", () => {
    const schema = buildAgentSchema(index, rules.optionLists, rules.onboardingType);
    expect(schema.corporationType).toMatchObject({
      step: "pre-deal-closing",
      otherSteps: ["post-deal-closing"],
    });
    expect(schema.tradingNames.otherSteps).toBeUndefined();
  });

  it("keeps the shared questions when Part A doesn't show them", () => {
    const schema = buildAgentSchema(index, {}, "onboarding_notstarted_welcome_email");
    for (const name of ["corporationType", "incorporationType", "entityName", "proposedNames"]) {
      expect(schema[name]).toMatchObject({ step: "post-deal-closing", writable: false });
    }
  });

  it("leaves out the director step when Prelim KYC is off", () => {
    const schema = buildAgentSchema(index, {}, "onboarding_notstarted_welcome_email");
    expect(schema["directorDetails[]"]).toBeUndefined();
    expect(schema.agentFullName).toBeDefined();
  });
});

describe("reading", () => {
  it("returns known fields only", () => {
    const values = pickValues(index, {
      agentFullName: "Demo Person",
      authToken: "secret",
      signatureKeys: ["secret"],
      residencyIdentification: { singaporeResident: "no", passport: { passportNumber: "A1234567" } },
      directorDetails: [{ id: "d1", fullName: "Demo Director", internalNote: "secret" }],
    });
    expect(JSON.stringify(values)).not.toContain("secret");
    expect(values).toMatchObject({
      agentFullName: "Demo Person",
      residencyIdentification: { passport: { passportNumber: "A1234567" } },
      directorDetails: [{ id: "d1", fullName: "Demo Director" }],
    });
  });

  it("returns the answers from Part B too", () => {
    const partB = {
      corporationType: "others",
      registeredOfficeAddress: { country: "Singapore" },
      industryCodeValues: { primaryIndustryCode: { primaryIndustryCodeOption: "62011" } },
      paidUpCapital: [{ currency: "SGD", totalShares: 100 }],
      tradingNames: "Sample Trading",
      officerDetails: [
        {
          id: "p1",
          fullName: "Demo Party",
          uniqueId: { citizenshipCheck: "yes", nric: { nricNumber: "S0000000A" } },
          shareholdingDetails: [{ id: "s1", noOfShares: 100 }],
        },
        { id: "p2", companyName: "Sample Pte Ltd" },
      ],
      corporateShareholder: "Yes",
      shareholdingChart: [{ id: "f1", name: "chart.pdf" }],
    };
    const form = {
      ...partB,
      officerDetails: partB.officerDetails.map((item) => ({ ...item, internalNote: "secret" })),
    };
    const values = pickValues(index, form);
    expect(values).toMatchObject({
      ...partB,
      officerDetails: [
        { ...partB.officerDetails[0], uniqueId: { nric: { nricNumber: "S0000000A" } } },
        partB.officerDetails[1],
      ],
    });
    expect(JSON.stringify(values)).not.toContain("secret");
    expect(read(form, "officerDetails.p1.fullName")).toBe("Demo Party");
  });

  it("covers every field on every screen of the form", () => {
    const steps = (workflow as unknown as WorkflowConfig).steps;
    const covered = new Set([...index.values()].flat().map(({ screen }) => screen.id));
    expect([...covered].sort()).toEqual(steps.flatMap((step) => step.screens.map(({ id }) => id)).sort());

    const missing: string[] = [];
    const known = new Set([...index.values()].flat().flatMap(({ field, array, branch }) => [field.id, array?.id, branch?.toggle.id]));
    const visit = (fields: FormValues[] | undefined) =>
      fields?.forEach((field) => {
        if (field.type === "conditional") return visit(field.fields as FormValues[]);
        if (field.type && !field.hideView && !known.has(field.id as string)) missing.push(field.id as string);
      });
    steps.forEach((step) => step.screens.forEach((screen) => visit(screen.formFields as unknown as FormValues[])));
    expect(missing).toEqual([]);
  });

  it("reports each changed row, also when a row has no id", () => {
    const rows = (first: string) => [{ currency: first }, { currency: "SGD" }];
    expect(
      getChangedPaths(index, { paidUpCapital: rows("USD") }, { paidUpCapital: rows("MYR") })
    ).toEqual(["paidUpCapital.0.currency"]);
  });

  it("reports the paths that changed", () => {
    const before = { agentFullName: "A", directorDetails: [{ id: "d1", fullName: "A" }] };
    const after = { agentFullName: "A", directorDetails: [{ id: "d1", fullName: "B" }] };
    expect(getChangedPaths(index, before, after)).toEqual(["directorDetails.d1.fullName"]);
  });
});

describe("writing", () => {
  const open: FormValues = { capacity: ["Director"] };

  it("refuses fields that are unknown, blocked or locked", () => {
    const { results, changes } = apply(open, {
      nope: "x",
      __proto__x: "x",
      uen: "111111111J",
      agentEmail: "demo@example.com",
      "directorDetails.0.fullName": "x",
    });
    expect(results.every(({ ok }) => !ok)).toBe(true);
    expect(changes).toEqual([]);
  });

  it("still fills Part A only", () => {
    const schema = buildAgentSchema(index, rules.optionLists, rules.onboardingType);
    const writable = Object.values(schema).filter((field) => field.writable);
    expect(new Set(writable.map(({ step }) => step))).toEqual(new Set(["pre-deal-closing"]));
    const form = { ...open, officerDetails: [{ id: "p1" }] };
    const { results, changes } = apply(form, { tradingNames: "Demo", "officerDetails.p1.fullName": "Demo" });
    expect(results.every(({ ok }) => !ok)).toBe(true);
    expect(changes).toEqual([]);
  });

  it("needs capacity first, in any order within a batch", () => {
    expect(apply({}, { agentFullName: "Demo" }).results[0].ok).toBe(false);
    const { results } = apply({}, { agentFullName: "Demo", capacity: ["Director"] });
    expect(results.map(({ ok }) => ok)).toEqual([true, true]);
  });

  it("answers the ID questions that lead to the passport box", () => {
    const { form } = apply(open, { [PASSPORT]: "A1234567" });
    expect(form.residencyIdentification).toEqual({
      singaporeResident: "no",
      employmentPass: "no",
      passport: { passportNumber: "A1234567" },
    });
  });

  it("doesn't replace an ID of another type", () => {
    const form = { ...open, residencyIdentification: { singaporeResident: "yes", nric: { nricNumber: "S0000000A" } } };
    const outcome = apply(form, { [PASSPORT]: "A1234567" });
    expect(outcome.results[0].ok).toBe(false);
    expect(outcome.form).toBe(form);
  });

  it.each([
    ["12/05/1990", false],
    ["1990-02-30", false],
    ["2999-01-01", false],
    ["1990-05-12", true],
  ])("checks the date of birth %s", (value, ok) => {
    const form = { ...open, directorDetails: [director("d1")] };
    expect(apply(form, { "directorDetails.d1.dateOfBirth": value }).results[0].ok).toBe(ok);
  });

  it("only accepts listed options", () => {
    const form = { ...open, directorDetails: [director("d1")] };
    const { results } = apply(form, {
      "directorDetails.d1.gender": "Banana",
      agentNationality: "Malaysian",
    });
    expect(results.map(({ ok }) => ok)).toEqual([false, true]);
    expect(apply(open, { agentNationality: "Malaysian" }, { optionLists: {} }).results[0].ok).toBe(false);
  });

  it("writes to the right director after another is deleted", () => {
    const form = { ...open, directorDetails: [director("d2")] };
    const { results, form: updated } = apply(form, {
      "directorDetails.d1.fullName": "Wrong",
      "directorDetails.d2.fullName": "Right",
    });
    expect(results.map(({ ok }) => ok)).toEqual([false, true]);
    expect(read(updated, "directorDetails.d2.fullName")).toBe("Right");
  });

  it("shows owner type only for owners, and keeps the form's own shape", () => {
    const form = { ...open, directorDetails: [director("d1")] };
    const path = "directorDetails.d1.boTypes";
    expect(apply(form, { [path]: "ultimateControl" }).results[0].ok).toBe(false);
    const { form: updated } = apply(form, {
      [path]: "ultimateControl",
      "directorDetails.d1.isDirectorAndBo": true,
    });
    expect((updated.directorDetails as FormValues[])[0]).toMatchObject({
      boTypes: "ultimateControl",
      boTypesForDirector: { boTypes: "ultimateControl" },
      relationStatusDisable: true,
    });
  });

  it("keeps a filled ID when nationality changes", () => {
    const form = { ...open, directorDetails: [director("d1")] };
    const id = "directorDetails.d1.uniqueId.passport.passportNumber";
    const { form: updated, results } = apply(form, {
      [id]: "A1234567",
      "directorDetails.d1.nationality": "Malaysian",
    });
    expect(results.every(({ ok }) => ok)).toBe(true);
    expect(read(updated, id)).toBe("A1234567");
  });

  it("never puts a refused value in its error", () => {
    const { results } = apply(open, { [PASSPORT]: "secret!!", agentNationality: "secret!!" });
    expect(results.every(({ ok }) => !ok)).toBe(true);
    expect(results.map(({ error }) => error).join()).not.toContain("secret");
  });
});

describe("mergeSavedFormData", () => {
  it("keeps edits made while a save was running", () => {
    const before = { name: "old", city: "A", gone: 1 };
    expect(
      mergeSavedFormData({ name: "typed", city: "A", added: 2 }, before, { ...before, city: "saved" })
    ).toEqual({ name: "typed", city: "saved", added: 2 });
  });
});

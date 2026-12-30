import type { AgentFormSchema, FieldSchema } from "./contract";

export type FormValues = Record<string, unknown>;

interface HiddenRule {
  dependsOn: string;
  /** False means the rule looks at the onboarding type, not an answer */
  formDataValue?: boolean;
  hideWhen?: unknown;
  showWhen?: unknown;
}

interface ToggleOption {
  dataKey?: string;
  nextStep?: string;
  fields?: FieldConfig[];
}

export interface ToggleStep {
  id: string;
  yesOption?: ToggleOption;
  noOption?: ToggleOption;
}

/** The parts of a workflow JSON field that the bridge uses */
export interface FieldConfig {
  id: string;
  type?: string;
  label?: string;
  title?: string;
  description?: string;
  required?: boolean;
  validations?: string[];
  options?: string | { value?: unknown }[];
  minItems?: number;
  minDate?: string;
  uniqueValue?: boolean;
  hideView?: boolean;
  disabled?: boolean;
  disabledOnVerification?: boolean;
  enableWhen?: string;
  dependsOn?: string;
  showWhen?: unknown;
  hideWhen?: unknown;
  conditionalHidden?: HiddenRule[];
  fields?: FieldConfig[];
  itemFields?: FieldConfig[];
  /** The fields of one connected party, grouped by the tabs of its edit panel */
  tabFields?: Record<string, FieldConfig[]>;
  steps?: ToggleStep[];
  autoSelectWhen?: {
    fieldName: string;
    fieldValue: unknown;
    selectStep: string;
    selectOption: string;
  };
  triggers?: unknown[];
  conditionalRenderFields?: {
    dependedOn: string;
    showWhen: unknown;
    fields: FieldConfig[];
  }[];
}

export interface ScreenConfig {
  id: string;
  name?: string;
  formFields?: FieldConfig[];
  conditionalHidden?: HiddenRule[];
}

export interface WorkflowConfig {
  steps: { id: string; name?: string; screens: ScreenConfig[] }[];
}

/** Where a field sits inside a Yes/No ID question */
export interface ToggleBranch {
  toggle: FieldConfig;
  dataKey: string;
  /** Answers that lead to this branch, e.g. { singaporeResident: "no" } */
  answers: Record<string, "yes" | "no">;
}

export interface FieldNode {
  /** e.g. "agentFullName" or "directorDetails[].uniqueId.passport.passportNumber" */
  pattern: string;
  field: FieldConfig;
  /** The list this field belongs to, if it repeats */
  array?: FieldConfig;
  branch?: ToggleBranch;
  /** Fields around this one, whose show and hide rules also apply */
  parents: FieldConfig[];
  screen: ScreenConfig;
  stepId: string;
}

export type FieldIndex = Map<string, FieldNode[]>;
export type OptionLists = Record<string, string[]>;

/** The assistant reads the whole form, but fills Part A only */
const WRITABLE_STEPS = ["pre-deal-closing"];

const WRITABLE_TYPES = new Set([
  "text",
  "textarea",
  "email",
  "url",
  "number",
  "phoneNumber",
  "date",
  "select",
  "multiSelect",
  "radio",
  "boolean",
]);

const READ_ONLY_FIELDS = new Set([
  "uen", // can use up the limited ACRA lookups
  "addClientAdmin", // copies the client's details over the item
]);

/** A list with rows. A list inside a row is read as one value instead. */
export function isList(node: FieldNode): boolean {
  return (
    !node.array && ["array", "connectedParties"].includes(node.field.type ?? "")
  );
}

export function isInWritableStep(node: FieldNode): boolean {
  return WRITABLE_STEPS.includes(node.stepId);
}

export function isWritable(node: FieldNode): boolean {
  return (
    isInWritableStep(node) &&
    WRITABLE_TYPES.has(node.field.type ?? "") &&
    !READ_ONLY_FIELDS.has(node.field.id)
  );
}

/** Finds every field the bridge knows about, keyed by its pattern */
export function buildFieldIndex(workflow: WorkflowConfig): FieldIndex {
  const index: FieldIndex = new Map();

  const addNode = (node: FieldNode) => {
    const existing = index.get(node.pattern);
    // The same field can appear under more than one condition
    if (existing) existing.push(node);
    else index.set(node.pattern, [node]);
  };

  const addField = (
    field: FieldConfig,
    prefix: string,
    base: Omit<FieldNode, "pattern" | "field">
  ) => {
    if (field.type === "conditional") {
      const parents = [...base.parents, field];
      field.fields?.forEach((child) =>
        addField(child, prefix, { ...base, parents })
      );
      return;
    }
    if (field.type === "hierarchicalToggle") {
      addToggle(field, prefix, base);
      return;
    }
    if (isList({ ...base, field, pattern: field.id })) {
      addNode({ ...base, field, pattern: `${prefix}${field.id}[]` });
      const children =
        field.itemFields ?? Object.values(field.tabFields ?? {}).flat();
      children.forEach((child) =>
        addField(child, `${prefix}${field.id}[].`, {
          ...base,
          array: field,
          // The list's own rules use form answers, not item answers
          parents: [],
        })
      );
      return;
    }
    if (field.hideView || !field.type) return;

    addNode({ ...base, field, pattern: `${prefix}${field.id}` });

    field.conditionalRenderFields?.forEach((group) => {
      const condition: FieldConfig = {
        id: `${field.id}-extra`,
        type: "conditional",
        dependsOn: group.dependedOn,
        showWhen: group.showWhen,
      };
      group.fields.forEach((child) =>
        addField(child, prefix, {
          ...base,
          parents: [...base.parents, condition],
        })
      );
    });
  };

  const addToggle = (
    toggle: FieldConfig,
    prefix: string,
    base: Omit<FieldNode, "pattern" | "field">
  ) => {
    const visit = (
      step: ToggleStep | undefined,
      answers: ToggleBranch["answers"]
    ) => {
      if (!step || step.id in answers) return;
      for (const answer of ["yes", "no"] as const) {
        const option = answer === "yes" ? step.yesOption : step.noOption;
        const nextAnswers = { ...answers, [step.id]: answer };
        const { dataKey } = option ?? {};
        if (dataKey) {
          option?.fields?.forEach((child) =>
            addNode({
              ...base,
              field: child,
              pattern: `${prefix}${toggle.id}.${dataKey}.${child.id}`,
              branch: { toggle, dataKey, answers: nextAnswers },
            })
          );
        }
        if (option?.nextStep) {
          visit(
            toggle.steps?.find(({ id }) => id === option.nextStep),
            nextAnswers
          );
        }
      }
    };
    visit(toggle.steps?.[0], {});
  };

  for (const step of workflow.steps) {
    for (const screen of step.screens) {
      screen.formFields?.forEach((field) =>
        addField(field, "", { parents: [], screen, stepId: step.id })
      );
    }
  }
  return index;
}

const normalize = (value: unknown) =>
  value === "true" ? true : value === "false" ? false : value;

export function isHiddenByRules(
  rules: HiddenRule[] | undefined,
  values: FormValues,
  onboardingType: string
): boolean {
  return (rules ?? []).some((rule) => {
    const value =
      rule.formDataValue === false && rule.dependsOn === "onboardingType"
        ? onboardingType
        : values[rule.dependsOn];
    return (
      (rule.hideWhen !== undefined && value === rule.hideWhen) ||
      (rule.showWhen !== undefined && value !== rule.showWhen)
    );
  });
}

function isConditionMet(condition: FieldConfig, values: FormValues): boolean {
  if (!condition.dependsOn) return true;
  const value = normalize(values[condition.dependsOn]);

  if (condition.hideWhen !== undefined) {
    const isHidden = Array.isArray(condition.hideWhen)
      ? condition.hideWhen.includes(value)
      : condition.hideWhen === value;
    if (isHidden) return false;
  }
  if (condition.showWhen === "any") return Boolean(value);
  if (Array.isArray(value)) return value.includes(condition.showWhen);
  return value === condition.showWhen;
}

/**
 * Same show and hide rules as commonRenderScreen.
 * Conditions inside a repeating item look at that item's answers.
 */
export function isVisible(
  node: FieldNode,
  form: FormValues,
  item: FormValues | undefined,
  onboardingType: string
): boolean {
  const isHidden = (rules: HiddenRule[] | undefined) =>
    isHiddenByRules(rules, form, onboardingType);

  if (isHidden(node.screen.conditionalHidden)) return false;
  if (isHidden(node.array?.conditionalHidden)) return false;
  if (isHidden(node.branch?.toggle.conditionalHidden)) return false;
  if (isHidden(node.field.conditionalHidden)) return false;

  const conditionValues = node.array ? item ?? {} : form;
  return node.parents.every(
    (parent) =>
      !isHidden(parent.conditionalHidden) &&
      isConditionMet(parent, conditionValues)
  );
}

/** Same rules as commonRenderScreen: nothing is editable before "capacity" */
export function isEnabled(
  node: FieldNode,
  form: FormValues,
  isVerification: boolean
): boolean {
  if (node.pattern === "capacity") return true;
  if (!form.capacity) return false;

  const lockedByAcra =
    form.incorporationType === "existing" &&
    Array.isArray(form.acraFetchedValues) &&
    form.acraFetchedValues.includes(node.field.id);
  if (lockedByAcra && !node.array) return false;

  return [node.array, node.branch?.toggle, node.field].every(
    (field) =>
      !field ||
      (!field.disabled &&
        !(field.disabledOnVerification && isVerification) &&
        (!field.enableWhen || Boolean(form[field.enableWhen])))
  );
}

/** Allowed values, or undefined when the field takes free text */
export function getOptions(
  field: FieldConfig,
  optionLists: OptionLists
): string[] | undefined {
  if (typeof field.options === "string") return optionLists[field.options];
  return field.options?.map((option) => String(option.value));
}

/** Lists such as nationalities, which the form loads from an API. Only for fields the assistant can fill */
export function getOptionSources(index: FieldIndex): string[] {
  const sources = [...index.values()]
    .flat()
    .filter(isWritable)
    .map((node) => node.field.options)
    .filter((options): options is string => typeof options === "string");
  return [...new Set(sources)];
}

export function buildAgentSchema(
  index: FieldIndex,
  optionLists: OptionLists,
  onboardingType: string
): AgentFormSchema {
  const schema: AgentFormSchema = {};

  // The onboarding type is fixed, so some places can never appear for this client
  const canBeShown = (node: FieldNode) =>
    ![node.screen, node.array, ...node.parents, node.field].some((part) =>
      isHiddenByRules(
        part?.conditionalHidden?.filter(
          (rule) => rule.dependsOn === "onboardingType"
        ),
        {},
        onboardingType
      )
    );

  for (const [pattern, nodes] of index) {
    // Part A and Part B share some questions
    const shown = nodes.filter(canBeShown);
    if (shown.length === 0) continue;
    const [node] = shown;
    const { field, screen, stepId } = node;
    const steps = new Set(shown.map((place) => place.stepId));
    steps.delete(stepId);

    const regex = field.validations?.find((rule) => rule.startsWith("regex:"));
    const entry: FieldSchema = {
      type: field.type ?? "text",
      label: field.label ?? field.title ?? field.id,
      required: Boolean(field.required),
      writable: isWritable(node),
      step: stepId,
      screen: screen.id,
    };
    if (steps.size > 0) entry.otherSteps = [...steps];
    if (field.description) entry.description = field.description;
    if (field.type === "date") entry.format = "YYYY-MM-DD";
    if (regex) entry.pattern = regex.slice("regex:".length);
    if (field.minItems) entry.minItems = field.minItems;
    const options = getOptions(field, optionLists);
    if (options) entry.options = options;
    schema[pattern] = entry;
  }
  return schema;
}

import type { FieldResult, FieldUpdate } from "./contract";
import {
  findItem,
  getItems,
  hasOtherBranchData,
  isSameValue,
  readPath,
  resolvePath,
  writePath,
  type FieldTarget,
} from "./paths";
import {
  getOptions,
  isEnabled,
  isVisible,
  isWritable,
  type FieldIndex,
  type FieldNode,
  type FormValues,
  type OptionLists,
} from "./schema";
import { checkValue } from "./validate";

export interface FormRules {
  index: FieldIndex;
  optionLists: OptionLists;
  onboardingType: string;
  isVerification: boolean;
}

export interface AppliedUpdate {
  target: FieldTarget;
  value: unknown;
  source?: string;
  confidence?: number;
}

export interface ApplyOutcome {
  /** The form with every accepted value in it */
  form: FormValues;
  /** One per update, in the order they were sent */
  results: FieldResult[];
  /** Accepted values that differ from what was there */
  changes: AppliedUpdate[];
}

type Attempt =
  | { status: "done"; form: FormValues; change?: AppliedUpdate }
  | { status: "refused"; error: string }
  /** May work once another value in the same batch is in */
  | { status: "waiting"; error: string };

const refuse = (error: string): Attempt => ({ status: "refused", error });
const wait = (error: string): Attempt => ({ status: "waiting", error });

function isTakenByAnotherItem(
  node: FieldNode,
  form: FormValues,
  itemId: string | undefined,
  value: unknown
): boolean {
  if (!node.field.uniqueValue || !node.array) return false;
  const wanted = String(value).toLowerCase();
  return getItems(form, node.array.id).some(
    (item) =>
      item.id !== itemId &&
      String(item[node.field.id] ?? "").toLowerCase() === wanted
  );
}

function tryUpdate(
  update: FieldUpdate,
  form: FormValues,
  rules: FormRules
): Attempt {
  if (typeof update?.path !== "string") return refuse("The path is missing");

  const target = resolvePath(rules.index, update.path);
  if (!target) return refuse("Unknown field");
  if (!target.nodes.some(isWritable)) {
    return refuse("The assistant can't fill this field");
  }

  const item = findItem(form, target);
  if (target.itemId && !item) return refuse("This item doesn't exist");

  const node = target.nodes.find(
    (candidate) =>
      isWritable(candidate) &&
      isVisible(candidate, form, item, rules.onboardingType)
  );
  if (!node) return wait("This field isn't shown on the form right now");
  if (!isEnabled(node, form, rules.isVerification)) {
    return wait(
      form.capacity
        ? "This field is locked"
        : "This field is locked until capacity is filled in"
    );
  }

  const checked = checkValue(
    node.field,
    update.value,
    getOptions(node.field, rules.optionLists)
  );
  if (!checked.ok) return refuse(checked.error);

  const { value } = checked;
  if (isSameValue(readPath(form, target), value)) return { status: "done", form };
  if (isTakenByAnotherItem(node, form, target.itemId, value)) {
    return refuse("Another entry already uses this value");
  }
  if (node.branch && hasOtherBranchData(node.branch, item ?? form)) {
    return refuse("A different ID type is already filled in");
  }

  return {
    status: "done",
    form: writePath(form, target, node, value),
    change: {
      target,
      value,
      source: update.source,
      confidence: update.confidence,
    },
  };
}

/** Works out the new form without touching the real one */
export function applyUpdates(
  updates: FieldUpdate[],
  startForm: FormValues,
  rules: FormRules
): ApplyOutcome {
  let form = startForm;
  const results: FieldResult[] = [];
  const changes: AppliedUpdate[] = [];
  let pending = updates.map((update, position) => ({ update, position }));

  // One value can unlock another, so go round again while that still helps
  let hasProgress = true;
  while (hasProgress && pending.length > 0) {
    hasProgress = false;
    const stillWaiting: typeof pending = [];

    for (const entry of pending) {
      const attempt = tryUpdate(entry.update, form, rules);
      const error = attempt.status === "done" ? null : attempt.error;
      results[entry.position] = {
        path: String(entry.update?.path ?? ""),
        ok: attempt.status === "done",
        error,
      };
      if (attempt.status === "waiting") {
        stillWaiting.push(entry);
      } else if (attempt.status === "done") {
        form = attempt.form;
        if (attempt.change) changes.push(attempt.change);
        hasProgress = true;
      }
    }
    pending = stillWaiting;
  }

  return { form, results, changes };
}

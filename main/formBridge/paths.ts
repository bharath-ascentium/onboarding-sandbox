import {
  isList,
  type FieldConfig,
  type FieldIndex,
  type FieldNode,
  type FormValues,
  type ToggleBranch,
} from "./schema";

export interface FieldTarget {
  path: string;
  nodes: FieldNode[];
  /** Set when the field is inside a repeating item */
  itemId?: string;
}

const isRecord = (value: unknown): value is FormValues =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asRecord = (value: unknown): FormValues => (isRecord(value) ? value : {});

export const isEmpty = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "") ||
  (Array.isArray(value) && value.length === 0);

export function getItems(form: FormValues, arrayId: string): FormValues[] {
  const items = form[arrayId];
  return Array.isArray(items) ? items.filter(isRecord) : [];
}

/**
 * Finds the field a path points to. Repeating items are named by their id, not
 * their position, so deleting one can't send a value to the wrong person.
 */
export function resolvePath(
  index: FieldIndex,
  path: string
): FieldTarget | null {
  const nodes = index.get(path);
  if (nodes && !path.includes("[]")) return { path, nodes };

  const [arrayId, itemId, ...rest] = path.split(".");
  if (!itemId || rest.length === 0) return null;
  const itemNodes = index.get(`${arrayId}[].${rest.join(".")}`);
  return itemNodes ? { path, nodes: itemNodes, itemId } : null;
}

export function findItem(
  form: FormValues,
  target: FieldTarget
): FormValues | undefined {
  const arrayId = target.nodes[0].array?.id;
  if (!arrayId || !target.itemId) return undefined;
  return getItems(form, arrayId).find((item) => item.id === target.itemId);
}

function readField(node: FieldNode, container: FormValues): unknown {
  const { branch, field } = node;
  if (!branch) return container[field.id];
  const toggleValue = asRecord(container[branch.toggle.id]);
  return asRecord(toggleValue[branch.dataKey])[field.id];
}

export function readPath(form: FormValues, target: FieldTarget): unknown {
  const node = target.nodes[0];
  const container = node.array ? findItem(form, target) : form;
  return container && readField(node, container);
}

function getToggleOptions(toggle: FieldConfig) {
  return (toggle.steps ?? []).flatMap((step) => [
    step.yesOption,
    step.noOption,
  ]);
}

/** True when a different ID type, e.g. NRIC instead of passport, has data */
export function hasOtherBranchData(
  branch: ToggleBranch,
  container: FormValues
): boolean {
  const toggleValue = asRecord(container[branch.toggle.id]);
  return getToggleOptions(branch.toggle).some(
    (option) =>
      option?.dataKey &&
      option.dataKey !== branch.dataKey &&
      Object.values(asRecord(toggleValue[option.dataKey])).some(
        (value) => !isEmpty(value)
      )
  );
}

function writeField(
  node: FieldNode,
  container: FormValues,
  value: unknown
): FormValues {
  const { branch, field } = node;
  if (!branch) return { ...container, [field.id]: value };

  const toggleValue = asRecord(container[branch.toggle.id]);
  return {
    ...container,
    [branch.toggle.id]: {
      ...branch.answers,
      [branch.dataKey]: {
        ...asRecord(toggleValue[branch.dataKey]),
        [field.id]: value,
      },
    },
  };
}

/**
 * Nationality decides the first ID question, as it does in the edit panel.
 * An ID that is already filled in is left alone.
 */
function syncIdQuestion(
  array: FieldConfig,
  item: FormValues,
  changedFieldId: string
): FormValues {
  const toggle = array.itemFields?.find(
    ({ autoSelectWhen }) => autoSelectWhen?.fieldName === changedFieldId
  );
  if (!toggle?.autoSelectWhen) return item;

  const toggleValue = asRecord(item[toggle.id]);
  const hasId = getToggleOptions(toggle).some(
    (option) =>
      option?.dataKey &&
      Object.values(asRecord(toggleValue[option.dataKey])).some(
        (value) => !isEmpty(value)
      )
  );
  if (hasId) return item;

  const { fieldValue, selectStep, selectOption } = toggle.autoSelectWhen;
  return {
    ...item,
    [toggle.id]:
      item[changedFieldId] === fieldValue ? { [selectStep]: selectOption } : {},
  };
}

/** Same tidy-up the form does when a director is saved from the edit panel */
function tidyDirector(item: FormValues): FormValues {
  const isOwner = item.relationship === "Beneficial Owner";
  const isDirectorAndOwner =
    item.relationship === "Director" && item.isDirectorAndBo === true;

  let boTypes: unknown = "";
  let boTypesForDirector: unknown = "";
  if (isOwner || isDirectorAndOwner) {
    boTypes = item.boTypes;
    boTypesForDirector = isOwner ? undefined : { boTypes };
  }
  return {
    ...item,
    boTypes,
    boTypesForDirector,
    relationStatusDisable: isOwner || isDirectorAndOwner,
  };
}

/** Returns a copy of the form with one field changed */
export function writePath(
  form: FormValues,
  target: FieldTarget,
  node: FieldNode,
  value: unknown
): FormValues {
  const { array } = node;
  if (!array) return writeField(node, form, value);

  return {
    ...form,
    [array.id]: getItems(form, array.id).map((item) => {
      if (item.id !== target.itemId) return item;
      const updated = writeField(node, item, value);
      const synced = node.branch
        ? updated
        : syncIdQuestion(array, updated, node.field.id);
      return array.id === "directorDetails" ? tidyDirector(synced) : synced;
    }),
  };
}

/**
 * A new, blank repeating item. The form's own defaults are left out: a default
 * nationality would look like an answer somebody gave.
 */
export function createItem(array: FieldConfig, id: string): FormValues {
  const item: FormValues = { id, isNewShareholder: true };
  for (const field of array.itemFields ?? []) {
    if (field.type === "conditional") continue;
    if (field.type === "boolean") item[field.id] = false;
    else if (field.type === "hierarchicalToggle") item[field.id] = {};
    else if (field.type === "date") item[field.id] = null;
    else item[field.id] = "";
  }
  return item;
}

/** Every known field that exists in the form, with its real path and value */
export function flattenValues(
  index: FieldIndex,
  form: FormValues
): Map<string, unknown> {
  const values = new Map<string, unknown>();
  for (const [pattern, [node]] of index) {
    if (isList(node)) continue;
    if (!node.array) {
      values.set(pattern, readField(node, form));
      continue;
    }
    const fieldPath = pattern.slice(`${node.array.id}[].`.length);
    getItems(form, node.array.id).forEach((item, position) => {
      // Rows filled from ACRA can come without an id
      values.set(
        `${node.array?.id}.${String(item.id ?? position)}.${fieldPath}`,
        readField(node, item)
      );
    });
  }
  return values;
}

/** Known fields only, in the same shape as the form. Tokens never get out. */
export function pickValues(index: FieldIndex, form: FormValues): FormValues {
  const picked: FormValues = {};
  const pickInto = (
    output: FormValues,
    node: FieldNode,
    container: FormValues
  ) => {
    const value = readField(node, container);
    if (value === undefined) return;
    if (!node.branch) {
      output[node.field.id] = value;
      return;
    }
    const { toggle, dataKey } = node.branch;
    const toggleOutput = asRecord(output[toggle.id]);
    output[toggle.id] = {
      ...toggleOutput,
      [dataKey]: { ...asRecord(toggleOutput[dataKey]), [node.field.id]: value },
    };
  };

  for (const [node] of index.values()) {
    if (isList(node)) {
      picked[node.field.id] = getItems(form, node.field.id).map(({ id }) => ({
        id,
      }));
    } else if (node.array) {
      const outputs = picked[node.array.id] as FormValues[];
      getItems(form, node.array.id).forEach((item, position) =>
        pickInto(outputs[position], node, item)
      );
    } else {
      pickInto(picked, node, form);
    }
  }
  return picked;
}

/** Paths whose value differs between two versions of the form */
export function getChangedPaths(
  index: FieldIndex,
  before: FormValues,
  after: FormValues
): string[] {
  const beforeValues = flattenValues(index, before);
  const afterValues = flattenValues(index, after);
  const paths = new Set([...beforeValues.keys(), ...afterValues.keys()]);
  return [...paths].filter(
    (path) => !isSameValue(beforeValues.get(path), afterValues.get(path))
  );
}

export function isSameValue(a: unknown, b: unknown): boolean {
  if (isEmpty(a) && isEmpty(b)) return true;
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

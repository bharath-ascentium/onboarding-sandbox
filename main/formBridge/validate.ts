import { validateField } from "@incorp-inc/commons-package";
import { isEmpty } from "./paths";
import type { FieldConfig } from "./schema";

export type CheckedValue =
  | { ok: true; value: unknown }
  | { ok: false; error: string };

const fail = (error: string): CheckedValue => ({ ok: false, error });

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isRealDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function getToday(): string {
  const now = new Date();
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Checks the kind of value first. The app's validator doesn't: it accepts any
 * text for a dropdown and reads 12/05/1990 as 5 December.
 */
function checkType(
  field: FieldConfig,
  value: unknown,
  options: string[] | undefined
): CheckedValue {
  switch (field.type) {
    case "boolean":
      return typeof value === "boolean"
        ? { ok: true, value }
        : fail("Use true or false");

    case "number": {
      const isNumber =
        (typeof value === "number" && Number.isFinite(value)) ||
        (typeof value === "string" && /^\d+(\.\d+)?$/.test(value.trim()));
      return isNumber
        ? { ok: true, value: String(value).trim() }
        : fail("Use a number");
    }

    case "date":
      if (typeof value !== "string" || !isRealDate(value)) {
        return fail("Use a real date in the format YYYY-MM-DD");
      }
      return field.minDate === "today" && value < getToday()
        ? fail("The date can't be in the past")
        : { ok: true, value };

    case "select":
    case "radio":
      if (!options) return fail("The list of options isn't available");
      return typeof value === "string" && options.includes(value)
        ? { ok: true, value }
        : fail("Not one of the allowed options");

    case "multiSelect":
      if (!options) return fail("The list of options isn't available");
      return Array.isArray(value) &&
        value.every((entry) => options.includes(entry))
        ? { ok: true, value: [...new Set(value)] }
        : fail("Use a list of allowed options");

    default:
      return typeof value === "string"
        ? { ok: true, value: value.trim() }
        : fail("Use text");
  }
}

/** Error messages never repeat the value, so they are safe to log */
export function checkValue(
  field: FieldConfig,
  value: unknown,
  options: string[] | undefined
): CheckedValue {
  if (isEmpty(value)) return fail("The value is empty");

  const checked = checkType(field, value, options);
  if (!checked.ok) return checked;

  const error = validateField(
    // dependsOn would make the validator skip the field
    { ...field, dependsOn: undefined } as Parameters<typeof validateField>[0],
    checked.value,
    {},
    { stepId: "", screenId: "" }
  );
  return error ? fail(error.message || "Not a valid value") : checked;
}

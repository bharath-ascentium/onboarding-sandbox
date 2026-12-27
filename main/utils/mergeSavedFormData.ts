type FormValues = Record<string, unknown>;

/**
 * Combines the answers on screen with the ones a save has just finished with.
 * Anything that changed while the save was running is kept, so a slow save
 * can't put an older answer back.
 *
 * @param current answers on screen now
 * @param before answers on screen when the save started
 * @param saved answers the save worked with
 */
export function mergeSavedFormData(
  current: FormValues,
  before: FormValues,
  saved: FormValues
): FormValues {
  const merged: FormValues = { ...saved };
  const keys = new Set([...Object.keys(current), ...Object.keys(before)]);

  for (const key of keys) {
    if (current[key] === before[key]) continue;
    if (key in current) merged[key] = current[key];
    else delete merged[key];
  }
  return merged;
}

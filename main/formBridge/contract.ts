/**
 * The agreement between the onboarding form and the chat widget.
 * It imports nothing from the app, so it can move into a shared package later.
 * There is no submit() on purpose: only a person can submit the form.
 */
export const BRIDGE_VERSION = "1.0";

export type ReviewState = "unreviewed" | "accepted" | "edited";

export interface FieldUpdate {
  /** e.g. "agentFullName" or "directorDetails.<item id>.fullName" */
  path: string;
  value: unknown;
  /** Where the value came from, e.g. "passport.pdf p1" */
  source?: string;
  confidence?: number;
}

export interface FieldResult {
  path: string;
  ok: boolean;
  error: string | null;
}

export interface AddItemResult {
  ok: boolean;
  /** Path of the new item, e.g. "directorDetails.<item id>" */
  path: string | null;
  error: string | null;
  /** One result per value passed in */
  results: FieldResult[];
}

export interface FieldSchema {
  type: string;
  label: string;
  required: boolean;
  /** False when the bridge will always refuse to write this field */
  writable: boolean;
  step: string;
  /** More steps that show the same question */
  otherSteps?: string[];
  screen: string;
  description?: string;
  options?: string[];
  pattern?: string;
  format?: string;
  minItems?: number;
}

/** Keyed by path. Repeating items use "[]", e.g. "directorDetails[].fullName" */
export type AgentFormSchema = Record<string, FieldSchema>;

export interface BridgeContext {
  app: string;
  /** The random ID of the saved form. Never an email or anything personal */
  formId: string;
  step: string;
  sectionPath: string;
}

export interface FormBridge {
  version: string;
  getContext(): BridgeContext;
  getSchema(): AgentFormSchema;
  /** The whole form or one path, including answers that aren't saved yet */
  getValues(path?: string): unknown;
  setValues(updates: FieldUpdate[]): Promise<FieldResult[]>;
  addItem(
    arrayPath: string,
    values?: Record<string, unknown>,
    source?: string
  ): Promise<AddItemResult>;
  /** False when the field isn't on the form right now */
  focusField(path: string): Promise<boolean>;
  highlight(paths: string[]): void;
  getReviewState(): Record<string, ReviewState>;
  markReviewed(paths: string[], state: ReviewState): void;
}

export interface BridgeEvents {
  "bridge-ready": { version: string };
  "bridge-gone": undefined;
  /** Says which field changed, never the value */
  "field-changed": { path: string; byUser: boolean };
  "step-changed": { step: string; sectionPath: string };
}

declare global {
  interface Window {
    __ascentiumBridge?: FormBridge;
  }
}

export function notifyWidget<Name extends keyof BridgeEvents>(
  name: Name,
  detail: BridgeEvents[Name]
): void {
  window.dispatchEvent(new CustomEvent(`ascentium:${name}`, { detail }));
}

export function registerBridge(bridge: FormBridge): void {
  window.__ascentiumBridge = bridge;
  notifyWidget("bridge-ready", { version: bridge.version });
}

export function unregisterBridge(bridge: FormBridge): void {
  if (window.__ascentiumBridge !== bridge) return;
  delete window.__ascentiumBridge;
  notifyWidget("bridge-gone", undefined);
}

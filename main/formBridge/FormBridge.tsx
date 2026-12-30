"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { generateGUID, type Triggers } from "@incorp-inc/commons-package";
import { useForm } from "@/main/contexts/FormContext";
import { useWorkflow } from "@/main/contexts/WorkflowContext";
import { verificationStatus } from "@/main/utils/constants";
import { applyUpdates, type AppliedUpdate, type FormRules } from "./applyUpdates";
import { bridgeLog, shortPath } from "./bridgeLog";
import {
  BRIDGE_VERSION,
  notifyWidget,
  registerBridge,
  unregisterBridge,
  type AddItemResult,
  type FieldResult,
  type FieldUpdate,
  type FormBridge as Bridge,
} from "./contract";
import {
  createItem,
  findItem,
  getChangedPaths,
  getItems,
  isEmpty,
  isSameValue,
  pickValues,
  readPath,
  resolvePath,
} from "./paths";
import { reviewStore } from "./reviewStore";
import {
  buildAgentSchema,
  buildFieldIndex,
  getOptionSources,
  isEnabled,
  isInWritableStep,
  isVisible,
  type FieldNode,
  type FormValues,
  type OptionLists,
  type WorkflowConfig,
} from "./schema";

/** Time for the form to react to a value, e.g. clear an ID it no longer trusts */
const SETTLE_MS = 300;
const RENDER_TIMEOUT_MS = 3000;
const SCREEN_TIMEOUT_MS = 5000;
const CHANGE_LOG_DELAY_MS = 600;

const CLOSED = "The form isn't open for editing";
const LOST = "The form didn't keep this value";

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

async function waitFor(isDone: () => boolean, timeout: number) {
  const end = Date.now() + timeout;
  while (!isDone() && Date.now() < end) await delay(50);
  return isDone();
}

/** The form answer that holds this field, e.g. "directorDetails" */
const getTopField = (node: FieldNode) =>
  node.array ?? node.branch?.toggle ?? node.field;

async function loadOptionLists(sources: string[]): Promise<OptionLists> {
  const lists: OptionLists = {};
  await Promise.all(
    sources.map(async (source) => {
      try {
        const response = await fetch(`/api/${source.replace("api:", "")}`);
        if (!response.ok) return;
        const options: { value: string }[] = await response.json();
        lists[source] = options.map(({ value }) => value);
      } catch {
        // Without its list, the field refuses values and says why
      }
    })
  );
  return lists;
}

/**
 * Lets the chat widget read and fill this form through window.__ascentiumBridge.
 * It shows nothing, and it can't submit the form.
 */
export function FormBridge() {
  const workflow = useWorkflow();
  const { updateFormValue } = useForm();
  const {
    workflowDefinition,
    onboardingType,
    currentStep,
    currentScreen,
    navigateToScreen,
  } = workflow;
  const formData: FormValues = workflow.formData;

  // The app loads the definition again on every screen change. Comparing the
  // content keeps the bridge open, because only a real change should close it.
  const definition = useMemo(
    () => (workflowDefinition ? JSON.stringify(workflowDefinition) : null),
    [workflowDefinition]
  );
  const index = useMemo(
    () =>
      definition
        ? buildFieldIndex(JSON.parse(definition) as WorkflowConfig)
        : null,
    [definition]
  );
  // Another form gets its own bridge
  const formId = String(formData.id ?? "");
  const [optionLists, setOptionLists] = useState<OptionLists | null>(null);

  useEffect(() => {
    if (!index) return;
    let isCurrent = true;
    loadOptionLists(getOptionSources(index)).then((lists) => {
      if (isCurrent) setOptionLists(lists);
    });
    return () => {
      isCurrent = false;
    };
  }, [index]);

  const isReady = Boolean(
    index &&
      optionLists &&
      // Only comes from the saved record, so the saved answers have loaded
      formData.id &&
      workflow.emailVerified &&
      workflow.currentLoggedEmail &&
      !workflow.stageCompleted
  );

  // The bridge outlives single renders, so it always reads from here
  const latest = useRef({
    formData,
    updateFormValue,
    navigateToScreen,
    currentStep,
    currentScreen,
    isReady,
    isVerification: false,
  });
  useLayoutEffect(() => {
    latest.current = {
      formData,
      updateFormValue,
      navigateToScreen,
      currentStep,
      currentScreen,
      isReady,
      isVerification: verificationStatus.includes(workflow.instanceStatus),
    };
  });

  const isWriting = useRef(false);

  // Open the doorway
  useEffect(() => {
    if (!isReady || !index || !optionLists) return;

    const getRules = (): FormRules => ({
      index,
      optionLists,
      onboardingType,
      isVerification: latest.current.isVerification,
    });
    // A widget may still hold this bridge after the form has closed
    let isOpen = true;
    const canWrite = () => isOpen && latest.current.isReady;

    const save = async (form: FormValues, changes: AppliedUpdate[]) => {
      const before = latest.current.formData;
      const fields = new Map(
        changes.map(({ target }) => {
          const field = getTopField(target.nodes[0]);
          return [field.id, field];
        })
      );
      for (const [id, field] of fields) {
        latest.current.updateFormValue(
          id,
          form[id],
          {},
          false,
          field.triggers as Triggers[] | undefined
        );
      }
      await waitFor(
        () => latest.current.formData !== before,
        RENDER_TIMEOUT_MS
      );
      await delay(SETTLE_MS);
    };

    const getLost = (changes: AppliedUpdate[]) =>
      changes.filter(
        ({ target, value }) =>
          !isSameValue(readPath(latest.current.formData, target), value)
      );

    const writeValues = async (
      updates: FieldUpdate[]
    ): Promise<FieldResult[]> => {
      const { form, results, changes } = applyUpdates(
        updates,
        latest.current.formData,
        getRules()
      );
      // If a path was sent twice, the last value counts
      const finalChanges = [
        ...new Map(changes.map((change) => [change.target.path, change])).values(),
      ];
      if (finalChanges.length === 0) return results;

      isWriting.current = true;
      try {
        for (const { target, source, confidence } of finalChanges) {
          reviewStore.markAiFilled(target.path, { source, confidence });
        }
        await save(form, finalChanges);

        // Changing nationality makes the form clear the ID, so put it back once.
        // A different value means the user typed, and that is left alone.
        const cleared = getLost(finalChanges).filter(({ target }) =>
          isEmpty(readPath(latest.current.formData, target))
        );
        if (cleared.length > 0 && canWrite()) {
          const retry = applyUpdates(
            cleared.map(({ target, value }) => ({ path: target.path, value })),
            latest.current.formData,
            getRules()
          );
          if (retry.changes.length > 0) await save(retry.form, retry.changes);
        }

        const lost = new Set(
          getLost(finalChanges).map(({ target }) => target.path)
        );
        lost.forEach((path) => reviewStore.forget(path));
        return results.map((result) =>
          result.ok && lost.has(result.path)
            ? { ...result, ok: false, error: LOST }
            : result
        );
      } finally {
        isWriting.current = false;
      }
    };

    // Writes run one after another, so none starts from an old form
    let queue: Promise<unknown> = Promise.resolve();
    const inTurn = <T,>(task: () => Promise<T>): Promise<T> => {
      const run = queue.then(task);
      queue = run.catch(() => undefined);
      return run;
    };

    const logResults = (results: FieldResult[]) => {
      for (const { path, ok, error } of results) {
        bridgeLog(ok ? "OK" : "FAIL", shortPath(path) + (error ? `: ${error}` : ""));
      }
      const okCount = results.filter(({ ok }) => ok).length;
      bridgeLog("RESULT", `${okCount} ok, ${results.length - okCount} failed`);
    };

    const addItem = async (
      arrayPath: string,
      values: Record<string, unknown>,
      source?: string
    ): Promise<AddItemResult> => {
      const refuse = (error: string): AddItemResult => ({
        ok: false,
        path: null,
        error,
        results: [],
      });
      const arrayId = String(arrayPath).replace(/\[\]$/, "");
      const node = index.get(`${arrayId}[]`)?.[0];
      const { formData: form, isVerification } = latest.current;

      if (!canWrite()) return refuse(CLOSED);
      if (!node) return refuse("Unknown list");
      if (!isInWritableStep(node)) {
        return refuse("The assistant can't add to this list");
      }
      if (!isVisible(node, form, undefined, onboardingType)) {
        return refuse("This list isn't shown on the form right now");
      }
      if (!isEnabled(node, form, isVerification)) {
        return refuse("This list is locked");
      }

      const id = generateGUID(32);
      const path = `${arrayId}.${id}`;
      const hasItem = () =>
        getItems(latest.current.formData, arrayId).some(
          (item) => item.id === id
        );
      latest.current.updateFormValue(arrayId, [
        ...getItems(form, arrayId),
        createItem(node.field, id),
      ]);
      if (!(await waitFor(hasItem, RENDER_TIMEOUT_MS))) return refuse(LOST);

      const results = await writeValues(
        Object.entries(values).map(([field, value]) => ({
          path: `${path}.${field}`,
          value,
          source,
        }))
      );
      return { ok: true, path, error: null, results };
    };

    const getContext = () => {
      const { currentStep: step, currentScreen: screen } = latest.current;
      return {
        app: "onboarding",
        formId,
        step,
        sectionPath: `${step}/${screen}`,
      };
    };

    const bridge: Bridge = {
      version: BRIDGE_VERSION,
      getContext,

      getSchema() {
        const schema = buildAgentSchema(index, optionLists, onboardingType);
        bridgeLog("GET_SCHEMA", `${Object.keys(schema).length} fields`);
        return schema;
      },

      getValues(path) {
        if (!canWrite()) return undefined;
        bridgeLog("GET_VALUES", path ? shortPath(path) : "whole form");
        const form = latest.current.formData;
        if (path === undefined) return structuredClone(pickValues(index, form));
        const target = resolvePath(index, path);
        if (target) return structuredClone(readPath(form, target));
        return structuredClone(pickValues(index, form)[path]);
      },

      setValues: (updates) =>
        inTurn(async () => {
          if (!Array.isArray(updates)) {
            throw new TypeError("setValues needs a list of updates");
          }
          bridgeLog("SET_VALUES", `${updates.length} sent`);
          const results = canWrite()
            ? await writeValues(updates)
            : updates.map((update) => ({
                path: String(update?.path ?? ""),
                ok: false,
                error: CLOSED,
              }));
          logResults(results);
          return results;
        }),

      addItem: (arrayPath, values = {}, source) =>
        inTurn(async () => {
          bridgeLog("ADD_ITEM", String(arrayPath));
          const result = await addItem(arrayPath, values, source);
          bridgeLog(
            result.ok ? "OK" : "FAIL",
            result.ok
              ? `added ${shortPath(result.path ?? "")}`
              : `${arrayPath}: ${result.error}`
          );
          if (result.results.length > 0) logResults(result.results);
          return result;
        }),

      async focusField(path) {
        const { formData: form, navigateToScreen: goTo } = latest.current;
        const target =
          resolvePath(index, path) ??
          // The list itself, e.g. "directorDetails"
          (index.has(`${path}[]`)
            ? { path, nodes: index.get(`${path}[]`)! }
            : null);
        const node = target?.nodes.find((candidate) =>
          isVisible(candidate, form, findItem(form, target), onboardingType)
        );
        if (!node || !canWrite()) return false;

        const selector = `[data-bridge-field="${CSS.escape(getTopField(node).id)}"]`;
        const find = () => document.querySelector<HTMLElement>(selector);
        if (!find()) goTo(node.stepId, node.screen.id);
        await waitFor(() => find() !== null, SCREEN_TIMEOUT_MS);

        const element = find();
        bridgeLog("FOCUS", `${shortPath(path)}${element ? "" : ": not found"}`);
        element?.scrollIntoView({ behavior: "smooth", block: "center" });
        element
          ?.querySelector<HTMLElement>("input, select, textarea, button")
          ?.focus({ preventScroll: true });
        return element !== null;
      },

      highlight: (paths) => reviewStore.highlight(paths),
      getReviewState: () => reviewStore.getAll(),
      markReviewed: (paths, state) =>
        paths.forEach((path) => reviewStore.setState(path, state)),
    };

    registerBridge(bridge);
    bridgeLog("READY", `bridge v${BRIDGE_VERSION} is open`);

    return () => {
      isOpen = false;
      unregisterBridge(bridge);
      reviewStore.reset();
      bridgeLog("GONE", "bridge is closed");
    };
  }, [isReady, index, optionLists, onboardingType, formId]);

  // Say which fields changed, never what they changed to
  const previousForm = useRef<FormValues | null>(null);
  const changeLogTimers = useRef(
    new Map<string, ReturnType<typeof setTimeout>>()
  );
  useEffect(() => {
    if (!isReady || !index) {
      previousForm.current = null;
      return;
    }
    const before = previousForm.current;
    previousForm.current = formData;
    // Another form's answers are not changes to this one
    if (!before || before === formData || before.id !== formData.id) return;

    const byUser = !isWriting.current;
    for (const path of getChangedPaths(index, before, formData)) {
      const target = resolvePath(index, path);
      if (target?.itemId && !findItem(formData, target)) {
        reviewStore.forget(path);
      } else if (byUser) {
        reviewStore.setState(path, "edited");
      }
      notifyWidget("field-changed", { path, byUser });

      // One log line per field, not one per key press
      const timers = changeLogTimers.current;
      clearTimeout(timers.get(path));
      timers.set(
        path,
        setTimeout(() => {
          timers.delete(path);
          bridgeLog(
            "CHANGED",
            `${shortPath(path)} (by ${byUser ? "user" : "assistant"})`
          );
        }, CHANGE_LOG_DELAY_MS)
      );
    }
  }, [formData, isReady, index]);

  useEffect(() => {
    if (!isReady) return;
    notifyWidget("step-changed", {
      step: currentStep,
      sectionPath: `${currentStep}/${currentScreen}`,
    });
  }, [isReady, currentStep, currentScreen]);

  // Lets a developer try the bridge before the real widget exists
  const { instanceId, currentJurisdiction } = workflow;
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_APP_MODE !== "local" || !isReady) return;
    import("./localDemo").then(({ installLocalDemo }) =>
      installLocalDemo(`/api/v1/form-data/${instanceId}?jurisdiction=${currentJurisdiction}`)
    );
  }, [isReady, instanceId, currentJurisdiction]);

  return null;
}

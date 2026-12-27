---
title: "TDD-001: Frontend Form Bridge and Widget Listener"
aliases:
  - TDD-001
  - Form Bridge TDD
  - Frontend Form Bridge
tags:
  - ascentium-ai
  - tdd
  - architecture
  - frontend
  - form-bridge
  - status/draft
doc_type: TDD
tdd_number: 1
project: Ascentium AI
status: Draft
version: "0.1"
owner: Bharath Kumar MS
reviewers:
  - Sulav
  - Mahesh
  - Naveen
created: 2026-12-21
related:
  - "[[Project_One_Pager]]"
  - "[[ADR_001_A2A_over_MCP_Mesh]]"
  - "[[ADR_002_Direct_Backend_Access_for_Internal_Systems]]"
  - "[[PRD_Ascentium_AI_Onboarding_Assistant]]"
---

# TDD-001: Frontend Form Bridge and Widget Listener

| Field          | Value                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------- |
| Status         | Draft v0.1, for team review                                                                    |
| Date           | 21/12/2026                                                                                     |
| Owner          | Bharath Kumar MS                                                                               |
| Reviewers      | Sulav, Mahesh, Naveen                                                                          |
| Applies to     | How the assistant widget reads and writes the Onboarding form in the browser                   |
| Does not cover | Agent service internals, backend read tools ([[ADR_002_Direct_Backend_Access_for_Internal_Systems]]), A2A ([[ADR_001_A2A_over_MCP_Mesh]]), authentication |

> [!abstract] Summary
> The assistant fills and edits the Onboarding form **only through the frontend**. A small **Form Bridge** adapter lives inside the Onboarding codebase and opens a controlled doorway to the form's in-memory state. A separately deployed **assistant widget** finds that doorway, listens for change **signals**, **pulls** current values when the user sends a chat message, and applies the assistant's `set_fields` tool calls back through the bridge. Values are persisted by the form's **existing autosave**. The Onboarding backend needs **no new write endpoint**.
>
> **Signals are pushed, values are pulled, and only the widget talks to the assistant.**

---

## 1. Context

The Onboarding application is an existing Next.js platform built and owned by the platform team. Ascentium AI adds an assistant that extracts data from documents and fills the form, while the human reviews and submits (see [[Project_One_Pager]]).

Decisions this design implements (from the Stage 2 decisions log, to be recorded as ADR-003):

| ID | Decision |
|---|---|
| D3 | The agent never writes to the Onboarding backend. It fills the form through the frontend, and the existing autosave persists values. |
| D4 | Form tools (`get_form_values`, `set_fields`, ...) are requested by the LLM but **executed in the browser**. |
| D5 | The widget talks to the form only through a framework-agnostic **Form Bridge contract**, and ships as a separate micro-frontend. |
| D6 | The agent reads **form state, not the screen**, so it sees every field and step on any device. |
| D7 | AI-filled values autosave like normal values, tagged as AI-filled, with undo. *(Proposed)* |
| D8 | Submit is not blocked. Submit opens a confirm list of AI-filled fields; provenance is recorded. |

### 1.1 Scope

| In scope | Out of scope |
|---|---|
| Form Bridge contract and Onboarding implementation | Agent service, LLM loop, OCR |
| Widget handshake, listener, snapshot builder | Backend read tools |
| Applying `set_fields` and returning results | A2A, Suggestion Set storage on the server |
| Review state (unreviewed / accepted / edited) | Authentication and token handling |
| Next.js integration | Visual design of the widget |

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **Form state** | The form's in-memory data (React Hook Form). The single source of truth for field values, including unsaved typing. |
| **Field path** | Stable, meaningful field identifier, e.g. `directors.0.passportNumber`. Treated as a public API. |
| **Form Bridge** | Small adapter **inside the platform codebase** that exposes read/write functions and emits change signals. |
| **Contract package** | `@ascentium/form-bridge`: shared types, event names and helpers. Owned by the AI team, imported by both sides. |
| **Widget** | The chat icon and panel. Separate codebase and deployment, loaded as a web component. |
| **Listener** | Code **inside the widget** that receives change signals and keeps a list of changed field paths. |
| **Snapshot** | Standard JSON describing the relevant form state, built by the widget once per chat message. |
| **Frontend tool** | A tool the LLM requests that the widget executes in the browser via the bridge. |
| **Suggestion Set** | Server-side record of what the AI suggested (values, sources, confidence, base version). See §8.4. |

---

## 3. Architecture overview

### 3.1 The three pieces and who owns them

```mermaid
graph LR
    subgraph P[Platform codebase - Onboarding, Next.js - platform team]
        F[Form state<br/>React Hook Form] <--> B[Form Bridge adapter]
    end
    subgraph C[Contract package - AI team]
        K[FormBridge interface<br/>event names<br/>registerBridge / notifyWidget]
    end
    subgraph W[Widget codebase - AI team]
        L[Listener] --> S[Snapshot builder]
        T[Frontend tool executor]
    end
    B -. implements .-> K
    W -. uses .-> K
    B -- signals --> L
    S -- pull values --> B
    T -- setValues --> B
    S -- message + snapshot --> A[Agent service]
    A -- tool_call stream --> T
    T -- tool_result --> A
```

- The **bridge is not a separate codebase in the middle.** It lives inside each platform's code because only code inside the form's component tree can reach its state.
- The **widget is written once** and reused on every Ascentium platform. Each platform only writes its own bridge adapter.

### 3.2 Communication rules

> [!important] Core rules
> 1. **Signals are pushed.** The bridge only announces *which* field changed and whether the user did it. No values.
> 2. **Values are pulled.** The widget reads current values from the bridge when it needs them (on Send, or when a tool asks).
> 3. **Only the widget talks to the agent service.** The bridge and listener never talk to the server.
> 4. **All writes go through the form's own API** (`setValue`), so validation, dirty tracking and autosave behave exactly as if the user typed.

---

## 4. End-to-end flow (story)

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant F as Form state (RHF)
    participant B as Form Bridge
    participant W as Widget (listener + executor)
    participant A as Agent service

    Note over F,B: Ch 1 - Page loads
    F->>B: FormBridge mounts inside FormProvider
    B->>W: registerBridge() + event "bridge-ready"
    Note over W: Ch 2 - Widget loads
    W->>B: waitForBridge(), getSchema()
    W->>A: start session with schema

    Note over U,F: User edits form by hand
    U->>F: types in a field
    F->>B: watch() fires
    B->>W: signal "field-changed" {path, byUser}
    W->>W: add path to changedSinceLastTurn

    Note over U,A: Ch 3 - User sends chat message + passport
    U->>W: "fill my details" + passport.pdf
    W->>A: upload file -> fileId
    W->>B: getContext(), getValues(path) for each changed path, getValues(section)
    W->>A: POST message + fileIds + snapshot
    W->>W: clear changedSinceLastTurn (on success)

    Note over A: Ch 4 - OCR, mapping, Suggestion Set (out of scope)
    A-->>W: stream: tool_call set_fields [...]
    Note over W,F: Ch 5 - Apply values
    W->>B: setValues(updates)
    B->>F: setValue + trigger (validation)
    F->>F: re-render, highlight "unreviewed", autosave (Ch 6)
    B-->>W: per-field results
    W->>A: tool_result (Ch 7)
    A-->>W: corrected set_fields (if any), then chat text
    W->>U: "Filled 12 fields in Step 3, tap to review"

    Note over U,F: Ch 9 - Submit
    U->>F: Submit
    F->>B: getReviewState()
    F->>U: confirm list of AI-filled fields, then existing submit flow
```

---

## 5. Component design

### 5.1 Form state (platform team, existing)

No behaviour changes to the form itself. Requirements the form must meet:

1. **Stable, meaningful field paths.** RHF `name` is the path. No generated IDs such as `field_17`. Renaming a path is a breaking change.
2. **Form defined from a schema** (Zod or JSON config) that drives UI, validation and the agent schema from one source.
3. **`.describe()` text on every field.** The LLM maps values to fields using these descriptions; they are the largest factor in fill accuracy.

```ts
export const onboardingSchema = z.object({
  company: z.object({
    registeredAddress: z.string().min(5)
      .describe("Registered office address in Singapore, as on ACRA BizFile"),
    ssic: z.string().regex(/^\d{5}$/)
      .describe("5-digit SSIC code for the primary business activity"),
  }),
  directors: z.array(z.object({
    fullName: z.string().describe("Full name exactly as on passport/NRIC"),
    passportNumber: z.string(),
    dateOfBirth: z.string().describe("DD/MM/YYYY"),
  })).min(1),
});
```

### 5.2 Form Bridge contract (contract package, AI team)

```ts
// @ascentium/form-bridge
export interface FormBridge {
  version: string;                                         // contract version, e.g. "1.0"
  getContext(): { app: string; step: string; sectionPath: string; entityType?: string };
  getSchema(): AgentFormSchema;                            // fields, types, rules, descriptions, steps
  getValues(path?: string): unknown;                       // whole form or one path, incl. unsaved edits
  setValues(updates: FieldUpdate[]): Promise<FieldResult[]>;
  addItem(arrayPath: string, item?: object): void;         // e.g. add a director
  focusField(path: string): void;                          // switch step + scroll + focus
  highlight(paths: string[]): void;
  attachFile(path: string, file: File): Promise<FieldResult>; // via the form's EXISTING upload flow
  getReviewState(): Record<string, ReviewState>;
  markReviewed(paths: string[], state: ReviewState): void;
}

export type ReviewState = "unreviewed" | "accepted" | "edited";
export interface FieldUpdate { path: string; value: unknown; source?: string; confidence?: number }
export interface FieldResult { path: string; ok: boolean; error: string | null }
```

> [!warning] Deliberately absent
> There is **no `submit()`** in the contract. Nothing outside the form can submit it.

### 5.3 Form Bridge implementation (platform team, Onboarding codebase)

**Where it lives:** inside `<FormProvider>`, so `useFormContext()` returns the same form object the inputs use. It renders nothing.

```tsx
<FormProvider {...form}>
  <FormBridge />                              {/* NEW: one line */}
  <form onSubmit={form.handleSubmit(onSubmit)}> ... </form>
</FormProvider>
```

```tsx
"use client";
// FormBridge.tsx (Onboarding codebase)
export function FormBridge() {
  const form = useFormContext();
  const aiFields = useAiFieldsStore();        // path -> { source, confidence, review }

  // PUSH: change signals (path only, no values)
  useEffect(() => {
    const sub = form.watch((_v, { name, type }) => {
      if (!name) return;
      const byUser = type === "change";
      if (byUser && aiFields.get(name)?.review === "unreviewed") aiFields.setReview(name, "edited");
      notifyWidget("field-changed", { path: name, byUser });
    });
    return () => sub.unsubscribe();
  }, [form]);

  // PULL + WRITE: open the doorway
  useEffect(() => {
    const bridge: FormBridge = {
      version: "1.0",
      getContext: () => currentContext(form),
      getSchema: () => buildAgentSchema(onboardingSchema),
      getValues: (path) => (path ? form.getValues(path) : form.getValues()),
      setValues: async (updates) => {
        const results: FieldResult[] = [];
        for (const u of updates) {
          if (!isKnownField(u.path)) { results.push({ path: u.path, ok: false, error: "unknown field" }); continue; }
          form.setValue(u.path, u.value, { shouldDirty: true, shouldValidate: true });
          const ok = await form.trigger(u.path);
          aiFields.set(u.path, { source: u.source, confidence: u.confidence, review: "unreviewed" });
          results.push({ path: u.path, ok, error: ok ? null : form.getFieldState(u.path).error?.message ?? "invalid" });
        }
        return results;
      },
      addItem: (arrayPath, item = {}) => fieldArrays[arrayPath].append(item),
      focusField: (path) => { goToStepContaining(path); form.setFocus(path); },
      highlight: (paths) => aiFields.highlight(paths),
      attachFile: (path, file) => uploadHandlers[path](file),
      getReviewState: () => aiFields.reviewMap(),
      markReviewed: (paths, state) => paths.forEach((p) => aiFields.setReview(p, state)),
    };
    registerBridge(bridge);
    return () => unregisterBridge();
  }, [form]);

  return null;
}
```

Implementation notes:

| Concern | How |
|---|---|
| Validation | `shouldValidate` + `trigger()` run the form's own rules; errors return to the agent so it can self-correct. |
| User vs AI change | `watch` `type === "change"` means user input; used to mark AI fields as `edited`. |
| Repeating groups | `addItem` calls the step's registered `useFieldArray().append`. |
| Uploads | `attachFile` calls the form's **existing** upload handler, so the same API and checks apply. |
| Highlighting | `aiFields` store is exposed via React context; the platform's field components render the "AI-filled · unreviewed" badge. |
| Guardrail | `isKnownField` rejects any path not in the schema. |
| Lifecycle | Bridge is unregistered on unmount so the widget cannot write to a form that no longer exists. |

### 5.4 Contract helpers and events

```ts
// @ascentium/form-bridge
export function registerBridge(bridge: FormBridge) {
  window.__ascentiumBridge = bridge;
  window.dispatchEvent(new CustomEvent("ascentium:bridge-ready", { detail: { version: bridge.version } }));
}
export function unregisterBridge() {
  delete window.__ascentiumBridge;
  window.dispatchEvent(new CustomEvent("ascentium:bridge-gone"));
}
export function notifyWidget(type: string, detail: unknown) {
  window.dispatchEvent(new CustomEvent(`ascentium:${type}`, { detail }));
}
```

| Event | Direction | Payload | Purpose |
|---|---|---|---|
| `ascentium:bridge-ready` | Bridge → widget | `{ version }` | Doorway is open |
| `ascentium:bridge-gone` | Bridge → widget | none | Form unmounted; stop writing |
| `ascentium:field-changed` | Bridge → widget | `{ path, byUser }` | Change **signal**, no value |
| `ascentium:step-changed` | Bridge → widget | `{ step }` | Optional: keep context current |

### 5.5 Widget (AI team, separate codebase)

#### 5.5.1 Handshake

The form and widget load independently, so either may be ready first.

```ts
function waitForBridge(): Promise<FormBridge> {
  return new Promise((resolve) => {
    if (window.__ascentiumBridge) return resolve(window.__ascentiumBridge);
    window.addEventListener("ascentium:bridge-ready",
      () => resolve(window.__ascentiumBridge!), { once: true });
  });
}

const bridge = await waitForBridge();
assertCompatible(bridge.version);           // refuse or degrade on unsupported major version
const schema = bridge.getSchema();          // once per session
```

#### 5.5.2 Listener: a to-do list of field paths

The listener stores **only paths**, never values. A Set ignores repeated changes to the same field.

```ts
const changedSinceLastTurn = new Set<string>();

window.addEventListener("ascentium:field-changed", (e: CustomEvent) => {
  changedSinceLastTurn.add(e.detail.path);
});
```

> [!tip] Why paths and not values
> A user can change a field many times between messages. Reading the value **at Send time** always gives the latest value with no extra logic.

#### 5.5.3 Snapshot builder (once per chat message)

```ts
function buildSnapshot(): FormSnapshot {
  const ctx = bridge.getContext();
  const changed: Record<string, unknown> = {};
  for (const path of changedSinceLastTurn) changed[path] = bridge.getValues(path);   // PULL now
  return {
    currentStep: ctx.step,
    changedSinceLastTurn: changed,
    currentSection: bridge.getValues(ctx.sectionPath),
    reviewState: bridge.getReviewState(),
  };
}
```

#### 5.5.4 Sending a message

```ts
async function onSend(text: string, files: File[]) {
  const fileIds = await Promise.all(files.map(uploadToAgentService));   // files first, get IDs
  const snapshot = buildSnapshot();
  const res = await fetch(`${AGENT_URL}/sessions/${sessionId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: text, attachments: fileIds, form: snapshot }),
  });
  if (res.ok) changedSinceLastTurn.clear();                             // clear only on success
  for await (const ev of readEvents(res.body!)) handleAgentEvent(ev);   // same connection streams back
}
```

#### 5.5.5 Frontend tool executor

```ts
const FRONTEND_TOOLS: Record<string, (args: any, b: FormBridge) => unknown> = {
  get_form_values: (a, b) => b.getValues(a?.path),
  set_fields:      (a, b) => b.setValues(a.updates),
  add_item:        (a, b) => b.addItem(a.arrayPath, a.item),
  focus_field:     (a, b) => b.focusField(a.path),
  attach_document: (a, b) => b.attachFile(a.path, fileStore.get(a.fileId)),
};

async function handleAgentEvent(ev: AgentEvent) {
  if (ev.type === "text_delta") return appendToChat(ev.text);
  if (ev.type !== "tool_call") return;
  if (!(ev.name in FRONTEND_TOOLS)) return sendToolResult(ev.id, { error: "unknown tool" });
  try {
    sendToolResult(ev.id, await FRONTEND_TOOLS[ev.name](ev.args, bridge));
  } catch (e) {
    sendToolResult(ev.id, { error: String(e) });     // always reply, or the server loop hangs
  }
}
```

---

## 6. Data contracts

### 6.1 Agent schema (from `getSchema()`, sent once per session)

```json
{
  "company.registeredAddress": { "type": "string", "required": true, "step": "Company",
    "description": "Registered office address in Singapore, as on ACRA BizFile" },
  "company.ssic": { "type": "string", "pattern": "^\\d{5}$", "step": "Company",
    "description": "5-digit SSIC code for the primary business activity" },
  "directors[]": { "type": "array", "min": 1, "step": "Directors", "items": {
    "fullName":       { "type": "string", "description": "Full name exactly as on passport/NRIC" },
    "dateOfBirth":    { "type": "string", "description": "DD/MM/YYYY" },
    "passportNumber": { "type": "string" } } }
}
```

### 6.2 Message request (widget → agent service)

```json
{
  "message": "fill my details from this passport",
  "attachments": ["file_8f2a"],
  "form": {
    "currentStep": "Directors",
    "changedSinceLastTurn": { "directors.0.fullName": "[Customer Name]" },
    "currentSection": { "directors": [ { "fullName": "[Customer Name]", "dateOfBirth": "", "passportNumber": "" } ] },
    "reviewState": {}
  }
}
```

### 6.3 Tool call (agent service → widget, streamed)

```json
{ "type": "tool_call", "id": "call_42", "name": "set_fields",
  "args": { "updates": [
    { "path": "directors.0.fullName",       "value": "[Customer Name]", "source": "passport.pdf p1", "confidence": 0.97 },
    { "path": "directors.0.passportNumber", "value": "[Passport No]",   "source": "passport.pdf p1", "confidence": 0.91 },
    { "path": "directors.0.dateOfBirth",    "value": "1990-05-12",      "source": "passport.pdf p1", "confidence": 0.95 } ] } }
```

### 6.4 Tool result (widget → agent service)

```json
{ "type": "tool_result", "id": "call_42", "result": [
  { "path": "directors.0.fullName",       "ok": true,  "error": null },
  { "path": "directors.0.passportNumber", "ok": true,  "error": null },
  { "path": "directors.0.dateOfBirth",    "ok": false, "error": "Use DD/MM/YYYY" } ] }
```

---

## 7. Next.js integration

```tsx
// app/onboarding/layout.tsx (Onboarding codebase)
import Script from "next/script";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Script src="https://cdn.ascentium.../agent-widget.v1.js" strategy="lazyOnload" />
      <ascentium-agent app="onboarding" />
    </>
  );
}
```

| Concern | Rule |
|---|---|
| Rendering | Bridge and widget are client-only (`"use client"`); widget is never server-rendered, avoiding hydration mismatches. |
| Performance | `strategy="lazyOnload"` keeps the widget off the form's critical path. |
| CSP | Allow the widget script origin and the agent service API origin. |
| Load order | Handled by the handshake (§5.5.1). |
| Styling | Web component with Shadow DOM, so widget styles and page styles do not leak into each other. |

### 7.1 Embedding options considered

| Option | Pros | Cons | Decision |
|---|---|---|---|
| npm package | Simplest, typed, no transport | Every widget release redeploys the platform; React-only | Rejected |
| **Web component** | Independent deploy, framework-agnostic, Shadow DOM | Shares the page's JS context | **Chosen** |
| iframe + `postMessage` | Strongest isolation | Sizing, focus and mobile UX issues; more plumbing | Fallback if isolation is required |

If the iframe option is adopted later, only the transport changes: `registerBridge` and events become `postMessage` RPC with request IDs and a strict origin check. Form, bridge and widget logic stay the same.

---

## 8. Behaviours

### 8.1 Autosave

`form.setValue` changes form state; the form's existing `watch`-driven, debounced autosave persists it. No new code and no new backend endpoint (D3, D7).

### 8.2 Full form visibility (mobile and multi-step)

The agent reads **form state**, not the DOM, so it sees fields on all steps regardless of screen size (D6).

| Case | Handling |
|---|---|
| Steps loaded lazily | Bridge loads them on request, or the agent reads the autosaved draft via backend read tools (Stage 2.2). |
| Repeating groups not yet created | `addItem("directors")` before filling. |
| User cannot see off-screen changes | Chat reply links to `focusField()`: "Filled 12 fields in Step 3, tap to review". |

### 8.3 User edits

- **Manual edit:** `watch` fires with `type: "change"` → AI field marked `edited` → signal to widget → included in next snapshot.
- **Edit via chat:** "change my address to X" → normal loop: snapshot → agent → `set_fields` → bridge.

### 8.4 Review state after page reload

Autosave stores values, not review flags, so flags are lost on reload. On start-up the widget fetches the session's **Suggestion Sets** from the agent service and compares them with current values:

| Current value | Restored state |
|---|---|
| Equals the AI suggestion | `unreviewed` (unless previously accepted) |
| Differs from the AI suggestion | `edited` |

### 8.5 Submit (D8)

Submit is not blocked. On Submit the form calls `getReviewState()`; if any field is `unreviewed`, it shows a confirm list ("8 fields were filled by the assistant", with sources). **Confirm & Submit** marks them `accepted`, records provenance, and continues the **existing** submit flow.

> [!warning] Compliance
> The strictness of confirm-on-submit is a CorpSec and compliance decision. Confirm before release.

---

## 9. Security considerations

1. **Bridge is a UI channel only.** It never makes permission decisions or fetches sensitive data. Browser code can be tampered with; authorization lives in the backend.
2. **Existing backend validation still applies** on autosave and submit. An agent-filled value is treated exactly like a typed value.
3. **No submit in the contract** and no submit frontend tool.
4. **Allow-listed tools.** The widget executes only tools in `FRONTEND_TOOLS`; unknown tool names are refused.
5. **Allow-listed fields.** `isKnownField` rejects paths not in the schema.
6. **Untrusted model output.** Chat output is rendered as text or sanitised markdown, never raw HTML (uploaded documents can carry injected content).
7. **Data minimisation.** Schema once per session; afterwards only the current section and changed fields are sent.

> [!warning] PDPA - flag for compliance review
> Form snapshots and uploaded documents contain personal data and are sent to the agent service and LLM. Review retention of files and extracted data, LLM hosting region (cross-border transfer), and data minimisation before release.

---

## 10. Reusing the widget on other Ascentium platforms

The widget and contract are unchanged. Each platform implements the bridge against its own form technology:

| Platform form tech | `getValues()` | Change subscription | Write |
|---|---|---|---|
| React Hook Form | `useFormContext().getValues()` | `form.watch(cb)` | `setValue` |
| Formik | `useFormikContext().values` | effect on `values` | `setFieldValue` |
| Redux / Zustand | `store.getState().form` | `store.subscribe(cb)` | dispatch / `set` |
| Angular Reactive Forms | `formGroup.getRawValue()` | `valueChanges.subscribe(cb)` | `patchValue` |
| Vue | `formState` | `watch(formState, cb, { deep: true })` | assign |

---

## 11. Responsibilities

### Platform team (per platform)

- [ ] Stable, meaningful field paths (public API)
- [ ] Form defined from a schema with `.describe()` text
- [ ] `FormBridge` adapter implementing the contract
- [ ] `<FormBridge />` placed inside `<FormProvider>`
- [ ] `useFieldArray` handles and upload handlers registered with the bridge
- [ ] "AI-filled · unreviewed" badge on field components
- [ ] Confirm-on-submit list using `getReviewState()`
- [ ] Widget script tag, `<ascentium-agent>` element and CSP entries

### AI team

- [ ] `@ascentium/form-bridge` contract package (types, helpers, events, versioning)
- [ ] Widget: handshake, listener, snapshot builder, streaming client, tool executor
- [ ] Review-state restore from Suggestion Sets
- [ ] Agent service endpoints: sessions, file upload, messages (streamed)

---

## 12. Open questions

1. Does the Onboarding form **load steps lazily**? (Platform team)
2. Do field paths **already exist and are they stable** today? (Platform team)
3. Are documents uploaded in the chat also **attached to the application** as KYC evidence via `attachFile`?
4. Should the agent also process documents uploaded through the **form's own upload fields**?
5. D7 is proposed, not agreed: autosave AI values immediately vs a pending layer.
6. Streaming transport: SSE vs WebSocket, and direct vs Next.js route-handler proxy (decided with authentication).

---

## Related documents

- [[Project_One_Pager]]
- [[ADR_001_A2A_over_MCP_Mesh]]
- [[ADR_002_Direct_Backend_Access_for_Internal_Systems]]
- [[PRD_Ascentium_AI_Onboarding_Assistant]]

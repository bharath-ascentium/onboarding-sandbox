---
title: "IMPL-001: Form Bridge implementation"
aliases:
  - IMPL-001
  - Bridge Implementation
tags:
  - ascentium-ai
  - implementation
  - frontend
  - form-bridge
  - status/draft
doc_type: Implementation
impl_number: 1
project: Ascentium AI
status: Draft
version: "0.1"
owner: Bharath Kumar MS
reviewers:
  - Sulav
  - Mahesh
  - Naveen
created: 2026-12-27
related:
  - "[[TDD_001_Frontend_Form_Bridge_and_Listener]]"
  - "[[ADR_003_HTTP_Backend_Communication_via_Tool_Gateway]]"
  - "[[Project_One_Pager]]"
---

# IMPL-001: Form Bridge implementation

| Field | Value |
|---|---|
| Status | Draft v0.1 |
| Date | 27/12/2026 |
| Owner | Bharath Kumar MS |
| Builds | The bridge inside the Onboarding frontend |
| Does not build | The chat widget, the agent service, login, backend calls |
| Design | [[TDD_001_Frontend_Form_Bridge_and_Listener]] |

> [!abstract] Summary
> The bridge is a small component inside the Onboarding form. It lets the assistant widget read the form, write to it, and hear when a field changes. It never submits the form, calls the agent, or saves anything to a server.

## 1. Instructions for Claude Code

Work in this order.

1. Read this whole document, then find the existing bridge code. Searching for `[BRIDGE` should locate it.
2. Answer the questions in section 2 from the code and report the answers before changing anything.
3. Compare the existing bridge with sections 4 to 6. List what is present, missing or different.
4. Extend the existing bridge. Do not write a second one beside it.
5. Add the tests in section 9 and run them.
6. Run the browser checks in section 10 and report each result as pass, fail or not run.

> [!danger] Limits
> - Do not add a submit function or call the form's submit handler.
> - Do not call the Onboarding backend from the bridge. File upload goes through the form's existing upload handler.
> - Do not write to `<input>` elements through the DOM.
> - Do not log field values. Log field paths only.
> - Do not rename existing form fields. If a name is unclear, report it.
> - Use made-up test data only.

## 2. Check these before coding

| #   | Question                                                                                      | Why it matters                                                                                               |
| --- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 1   | Which form library is used, and which version?                                                | The code here is for React Hook Form (RHF). Another library needs different read, write and subscribe calls. |
| 2   | Is there one form for all steps, or one per step?                                             | One bridge can only see one form instance.                                                                   |
| 3   | What triggers autosave: a form state change, or input events such as `onChange` and `onBlur`? | Autosave tied to input events will not run when the agent writes.                                            |
| 4   | Are values kept when a step closes (`shouldUnregister`)?                                      | If not, the agent loses sight of closed steps.                                                               |
| 5   | Which fields appear or disappear depending on another field, such as `incorporationType`?     | `getSchema()` has to follow those rules.                                                                     |
| 6   | Do any custom inputs call `setValue` directly?                                                | Their changes look like system changes instead of user changes. Section 7 has the fix.                       |
| 7   | Where is the existing file upload handler?                                                    | `attachFile` has to reuse it.                                                                                |

If question 1 or 2 has a different answer from what this document assumes, stop and report it.

## 3. Current state

The bridge already reports user changes:

```text
[BRIDGE 17:29:07] CHANGED    reside….nric.nricNumber (by user)
[BRIDGE 17:15:25] CHANGED    incorporationType (by user)
```

This shows that the bridge is mounted, is subscribed to the form, handles nested paths, and logs no values. The output does not show whether reading, writing, validation, uploads or cleanup work. Treat those as unbuilt until the tests pass.

The first path is shortened in the log. Check that the event itself carries the full path, because the widget uses it to fetch the value.

## 4. How the bridge connects to other parts

```mermaid
graph LR
    F[Onboarding form] <-->|read, write, subscribe| B[Form Bridge]
    B -->|events: field name only| W[Assistant widget]
    W -->|function calls| B
    W <-->|HTTPS| A[Agent service]
    F -->|existing autosave| O[Onboarding backend]
    B -.->|AI-filled marks| U[Field badges and submit check]
```

| Connection | Method | Direction |
|---|---|---|
| Form and bridge | `useFormContext()` | Both ways |
| Widget calls bridge | Functions on `window.__ascentiumBridge` | Widget asks, bridge answers |
| Bridge notifies widget | Browser events named `ascentium:*` | Bridge to widget |
| Bridge and form UI | The AI fields store | Bridge writes, badges read |

The widget and bridge share one browser tab, so they need no network call. The widget is the only part that talks to the agent service.

### A complete exchange

```mermaid
sequenceDiagram
    participant U as User
    participant F as Form
    participant B as Bridge
    participant W as Widget
    participant A as Agent service
    B->>W: bridge-ready
    W->>B: getSchema()
    U->>F: edits a field
    F->>B: change notification
    B->>W: field-changed (path, no value)
    U->>W: "fill this from my passport"
    W->>B: getValues(path)
    W->>A: message, file, values
    A-->>W: set_fields
    W->>B: setValues(updates)
    B->>F: write and validate
    B-->>W: one result per field
    W->>A: results
```

## 5. Inputs and outputs

### 5.1 What the form passes to the bridge

| Prop | Type | Purpose |
|---|---|---|
| `aiFields` | store | Remembers which fields the agent filled |
| `getSchema` | function | Returns the fields that apply right now |
| `getContext` | function | Returns the app, current step and section |
| `openField` | function | Opens the step that holds a field |
| `uploadFile` | function | The form's existing upload handler |
| `debug` | boolean | Turns console logs on. Keep it off in production. |

### 5.2 Functions the widget can call

| Function | Input | Output |
|---|---|---|
| `getContext()` | none | `{ app, step, sectionPath, entityType? }` |
| `getSchema()` | none | Fields that apply now, keyed by path |
| `getValues(path?)` | A path, or nothing for the whole form | A copy of the current value, including unsaved typing |
| `setValues(updates)` | List of `{ path, value, source?, confidence?, expectedValue? }` | One result per update, in the same order |
| `addItem(arrayPath, item?)` | `"directors"` and starting values | `{ index, path }` of the new row |
| `attachFile(path, file, source?)` | File field path and a `File` | One result |
| `focusField(path)` | Path | Nothing. The step opens and the field gets focus. |
| `highlight(paths)` | Paths | Nothing. The store is updated for the UI. |
| `getReviewState()` | none | `{ path: "unreviewed" \| "accepted" \| "edited" }` |
| `markReviewed(paths, state)` | Paths and a state | Nothing |

### 5.3 Events the bridge sends

| Event | Detail | Sent when | Widget response |
|---|---|---|---|
| `ascentium:bridge-ready` | `{ version }` | The form is mounted | Read the schema |
| `ascentium:bridge-gone` | `{}` | The form is unmounted | Stop calling the bridge |
| `ascentium:field-changed` | `{ path, source, byUser }` | A field changes | Remember the path |
| `ascentium:schema-changed` | `{}` | Fields appear or disappear | Read the schema again |
| `ascentium:form-reset` | `{}` | The whole form is replaced, for example when a draft loads | Read all values again |

`source` is `user`, `agent` or `system`. A system change comes from the form's own code.

### 5.4 Write results

```json
{ "path": "directors.0.dob", "ok": false, "written": true, "code": "INVALID", "error": "Use DD/MM/YYYY" }
```

| Code | Value written? | Meaning | What the widget or agent does |
|---|---|---|---|
| `OK` | Yes | Accepted | Continue |
| `INVALID` | Yes | The form's own rule failed | Correct it and write again, or ask the user |
| `CONFLICT` | No | The user changed the field after the agent read it | Ask the user which value to keep |
| `NO_SUCH_ITEM` | No | That row does not exist | Call `addItem`, then retry |
| `UNKNOWN_FIELD` | No | The path is not in the current form | Read the schema again |
| `READ_ONLY` | No | The field is locked | Tell the user |
| `WRITE_FAILED` | No | The write or upload failed | Report it |

An invalid value stays visible in the form with its error, the same as when a user types one.

### 5.5 Field paths

| Used in | Format | Example |
|---|---|---|
| Schema | `[]` for any row | `directors[].fullName` |
| Values, writes and events | Row number, from 0 | `directors.0.fullName` |

## 6. Required behaviour

| ID | Requirement | Test |
|---|---|---|
| R1 | Register on mount and clean up on unmount, including under React StrictMode | T1 |
| R2 | Send a change event with the path and source, and no value | T2 |
| R3 | Never write a field value to the console | T2 |
| R4 | Read unsaved values, and return a copy so the caller cannot alter the form | T2, T9 |
| R5 | Write through the form library so the value appears on screen | T3 |
| R6 | Mark agent-filled fields `unreviewed`, then `edited` if the user changes them | T3 |
| R7 | Refuse unknown, locked and missing-row paths without changing anything | T4 |
| R8 | Refuse a write when `expectedValue` no longer matches | T4 |
| R9 | Return the form's own validation message, including for fields not on screen | T5 |
| R10 | Add a row and allow it to be filled straight away | T6 |
| R11 | Process updates in order, so an earlier value can make a later field available | T7 |
| R12 | Upload through the existing handler and report failures | T8 |
| R13 | Tell the widget when the whole form is replaced | T9 |
| R14 | Keep AI marks on the right row when another row is removed | T10 |
| R15 | Offer no way to submit the form | T3, console check |


## 7. Form UI work

- [ ] Show an "AI-filled, please review" badge on fields marked `unreviewed`. Read the store with `useSyncExternalStore`.
- [ ] On submit, list the unreviewed fields with their sources and ask the user to confirm.
- [ ] After confirmation, mark them `accepted` and continue the existing submit flow.

## 9. Automated tests

| ID | Steps | Expected |
|---|---|---|
| T1 | Mount in StrictMode, then unmount | Bridge exists, then is removed, and `bridge-gone` is sent |
| T2 | Type in a field | Event has the path and `source: "user"`, no value in the event or log, and `getValues` returns the text |
| T3 | Call `setValues`, then type in the same field | Value on screen, source is `agent`, mark goes from `unreviewed` to `edited`, submit is not called |
| T4 | Write to an unknown, locked, missing-row and changed field | Correct code for each, and no value changes |
| T5 | Write a badly formatted date to a closed step, then a correct one | `INVALID` with the form's message, then `OK` |
| T6 | Add a director, then fill the name | New row appears and accepts the value |
| T7 | Set a controlling field and a field it reveals in one call | Both return `OK`, and `schema-changed` is sent |
| T8 | Attach a file with upload succeeding, then failing | `OK`, then `WRITE_FAILED` with the reason |
| T9 | Reset the form, then alter an object returned by `getValues` | `form-reset` is sent, and the form is unaffected by the alteration |
| T10 | Remove row 0 when row 2 has a mark | The mark moves to row 1 |
| T11 | Set a value through the bridge in the real form | The existing autosave request is sent |

T1 to T10 passed against the reference code on the small test form. T11 needs the Onboarding project. `focusField` and `highlight` have no automated test yet, so add one for each once the real step navigation is connected.

## 10. Browser checks

### 10.1 Console script

Open the form in development, paste the script, and run it with a plain text field:

```js
await verifyBridge("company.name", "Test Company")
```

Replace `company.name` with a real path, and choose a value that passes the field's rules. All 11 rows should show `PASS`.

```js
// Paste into the browser console on the form page. Use test data only.
async function verifyBridge(textFieldPath, testValue) {
  const b = window.__ascentiumBridge;
  const rows = [];
  const check = (name, pass) => rows.push({ check: name, result: pass ? "PASS" : "FAIL" });
  check("bridge is registered", !!b);
  if (!b) { console.table(rows); return rows; }

  check("no submit function", !Object.keys(b).some((k) => /submit/i.test(k)));
  const schema = b.getSchema();
  check("schema has fields", Object.keys(schema).length > 0);
  check("every field has a description", Object.values(schema).every((f) => f.description));

  const events = [];
  const listen = (e) => events.push(e.detail);
  window.addEventListener("ascentium:field-changed", listen);

  const before = b.getValues(textFieldPath);
  const [set] = await b.setValues([{ path: textFieldPath, value: testValue, source: "verify script" }]);
  check("write accepted", set.ok);
  check("value readable after write", b.getValues(textFieldPath) === testValue);
  check("write reported as agent", events.some((e) => e.path === textFieldPath && e.source === "agent"));
  check("signals carry no values", events.every((e) => !("value" in e)));
  check("field marked unreviewed", b.getReviewState()[textFieldPath] === "unreviewed");

  const [stale] = await b.setValues([{ path: textFieldPath, value: "x", expectedValue: "__stale__" }]);
  check("stale write refused", stale.code === "CONFLICT" && b.getValues(textFieldPath) === testValue);
  const [unknown] = await b.setValues([{ path: "not.a.field", value: "x" }]);
  check("unknown field refused", unknown.code === "UNKNOWN_FIELD");

  await b.setValues([{ path: textFieldPath, value: before ?? "" }]); // put the old value back
  window.removeEventListener("ascentium:field-changed", listen);
  console.table(rows);
  return rows;
}
```

The script puts the old value back, but autosave may run and the field keeps its `unreviewed` mark. Reload the page to clear the mark.

### 10.2 Expected log

```text
[BRIDGE 10:00:01] READY      version 1.0
[BRIDGE 10:00:05] CHANGED    incorporationType (by user)
[BRIDGE 10:00:05] SCHEMA     fields changed
[BRIDGE 10:00:12] CHANGED    company.name (by agent)
[BRIDGE 10:00:12] SET        company.name OK
```

### 10.3 Manual checks

- [ ] Type in a field on each step. Each change is logged as `(by user)`.
- [ ] Change `incorporationType`. `schema-changed` is sent if fields appear or disappear.
- [ ] Write a value with `setValues`, wait for autosave, then reload. The value is still there.
- [ ] Write to a step that is closed, then open it. The value is there.
- [ ] Leave the form page. `window.__ascentiumBridge` is `undefined`.
- [ ] Repeat the write check at mobile width.

## 11. Security and personal data

> [!warning] Before real client data is used
> - The Onboarding form currently opens with an email address alone. Real client data should not go to the agent until users have to prove who they are.
> - The form holds NRIC and passport details. Sending them to the agent service or a model needs a PDPA compliance review covering retention, hosting location and third-party sharing.

- Any script on the page can call `window.__ascentiumBridge`. Review the third-party scripts loaded on the form page.
- The bridge makes no permission decisions. The backend must still check every save and submit.
- Values from the agent are untrusted input and must pass the form's normal validation.

## 12. Changes from TDD-001

| TDD-001 | This document | Reason |
|---|---|---|
| `field-changed` has `byUser` only | Adds `source` | Separates agent writes from the form's own changes |
| Results have `ok` and `error` | Adds `code` and `written` | The agent can choose the right next step |
| No check for a user editing at the same time | Adds `expectedValue` and `CONFLICT` | Protects what the user just typed |
| `addItem` returns nothing | Returns `index` and `path` | The agent needs the path to fill the new row |
| No events for schema changes or resets | Adds both | Keeps the widget up to date |

Undoing an AI fill is still a proposal (D7) and is not part of this version.

## 13. Done when

- [ ] Section 2 is answered in writing
- [ ] R1 to R15 are met
- [ ] T1 to T11 pass
- [ ] The console script shows 11 passes on the real form
- [ ] The manual checks pass on desktop and mobile width
- [ ] No field value appears in the logs
- [ ] The existing form tests still pass

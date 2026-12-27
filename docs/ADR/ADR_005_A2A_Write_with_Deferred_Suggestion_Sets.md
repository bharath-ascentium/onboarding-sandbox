---
title: "ADR-005: A2A write through deferred Suggestion Sets"
aliases:
  - ADR-005
  - A2A Write with Deferred Suggestion Sets
  - Cross-application write flow
tags:
  - ascentium-ai
  - adr
  - architecture
  - a2a
  - deal-owner
  - form-filling
doc_type: ADR
adr_number: 5
project: Ascentium AI
status: Proposed
version: "0.1"
owner: "Bharath Kumar MS"
deciders:
  - "Bharath Kumar MS"
reviewers:
  - "Sulav"
  - "Mahesh"
  - "Naveen"
created: 2026-12-21
related:
  - "[[ADR_001_A2A_over_MCP_Mesh]]"
  - "[[ADR_003_In_App_Form_Filling_with_Suggestion_Sets]]"
  - "[[ADR_004_A2A_Read_for_Deal_Owners]]"
  - "[[Onboarding_Assistant_Design_Decisions]]"
  - "[[Project_One_Pager]]"
---

# ADR-005: A2A write through deferred Suggestion Sets

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 21/12/2026 |
| Owner | Bharath Kumar MS |
| Reviewers | Sulav, Mahesh, Naveen |
| Phase | After the MVP. A2A is out of scope for the first release. |
| Applies to | A Deal Owner in one Ascentium application asking to edit or add something in another application's form |
| Builds on | [[ADR_003_In_App_Form_Filling_with_Suggestion_Sets]], [[ADR_004_A2A_Read_for_Deal_Owners]], D3, D5, D7, D8 and D9 in [[Onboarding_Assistant_Design_Decisions]] |
| Not covered | Filling a form with nobody present, the delegated identity design, the agent registry (later ADRs) |

> [!abstract] Decision
> A cross-application write is prepared now and applied later. When a Deal Owner in App 2 asks for a change in App 1, App 1's agent reads the record, builds a Suggestion Set that records the form version it was based on, and saves it in App 1's agent store. Nothing is written to App 1's backend. App 1 replies with a link. When a human opens App 1's form through that link, the widget loads the pending Suggestion Set, checks that the form hasn't changed since, and applies it through the Form Bridge. If the form has changed, the field is shown as a conflict for the human to resolve. The write itself then follows the MVP path: the bridge fills the field, autosave saves it, and a human confirms at submit.

## In plain words

A Deal Owner working in App 2 asks the assistant to update a client's registered address in onboarding. The onboarding form lives in App 1, and nobody has it open. App 2's assistant asks App 1's assistant to prepare the change.

App 1's assistant finds the client's record, notes which version of the form it is looking at, and writes the change down as a suggestion. It does not touch the form. It replies "Draft ready, review here" with a link, and App 2 shows that to the Deal Owner.

Later, the Deal Owner clicks the link and App 1's form opens. The assistant in App 1 sees the waiting suggestion. If nobody has changed the form since the suggestion was made, the new address fills in, highlighted as not yet reviewed. If someone has changed it, the form shows both values ("Current" and "Suggested") and asks the Deal Owner to pick one. The form then saves as usual, and the Deal Owner checks everything and confirms at submit.

A2A only adds a gap between preparing the change and applying it. The change still goes in the same way as in the MVP, through the open form and with a human confirming it.

### Business view, part A: preparing the change (no form open)

```mermaid
graph TD
    subgraph A1["1. Deal Owner asks in App 2"]
        direction TB
        A11["Deal Owner in App 2:<br/>'Update [Client Company]'s registered address<br/>in onboarding to [New Registered Address]'"]
    end

    subgraph A2["2. App 2 agent sends an A2A task"]
        direction TB
        A21["Sends A2A task to App 1:<br/>goal: update registered address<br/>client: [Client Company]<br/>value: [New Registered Address]"]
    end

    subgraph A3["3. App 1 agent prepares the change"]
        direction TB
        A31["Backend READ: find the client's onboarding record"]
        A32["Backend READ: form schema + current saved draft<br/>+ its VERSION, e.g. v17 (thanks to autosave)"]
        A33["Builds a Suggestion Set:<br/>field company.registered_address<br/>value [New Registered Address]<br/>source: requested by Deal Owner via App 2<br/>base_version v17, expires in 7 days"]
        A34[("Saves it in App 1's AGENT store<br/>nothing written to App 1's backend")]
        A31 --> A32 --> A33 --> A34
    end

    subgraph A4["4. App 1 sends the A2A result"]
        direction TB
        A41["completed: 'Draft ready, review here'<br/>+ link to the App 1 form"]
    end

    subgraph A5["5. App 2 agent shows the Deal Owner"]
        direction TB
        A51["Message + link to App 1"]
    end

    A1 --> A2 --> A3 --> A4 --> A5
```

### Business view, part B: applying the change (Deal Owner opens the link)

```mermaid
graph TD
    subgraph B1["6. Deal Owner opens App 1"]
        direction TB
        B11["Deal Owner opens the App 1 form through the link<br/>and signs in to App 1 as usual"]
    end

    subgraph B2["7. Widget loads"]
        direction TB
        B21["Widget asks App 1 agent:<br/>'Any pending Suggestion Sets for this record?'"]
        B22["App 1 agent returns the pending Suggestion Set"]
        B21 --> B22
    end

    subgraph B3["8. Widget checks the version"]
        direction TB
        B31{"Is the form still at<br/>base_version v17?"}
        B32["YES<br/>Form Bridge: bridge.setValues<br/>field filled, highlighted 'unreviewed'"]
        B33["NO, someone changed it since<br/>field shown as CONFLICT:<br/>'Current: [Current Registered Address]<br/>Suggested: [New Registered Address]<br/>pick one'"]
        B31 -->|Yes| B32
        B31 -->|No| B33
    end

    subgraph B4["9. Frontend saves"]
        direction TB
        B41["Existing autosave saves the value<br/>tagged as AI-filled"]
    end

    subgraph B5["10. Review and submit"]
        direction TB
        B51["Deal Owner reviews"]
        B52["Clicks Submit"]
        B53["Confirm-on-submit list shows the AI-filled field<br/>with its source"]
        B54["Deal Owner confirms and the form is submitted"]
        B51 --> B52 --> B53 --> B54
    end

    B1 --> B2 --> B3
    B32 --> B4
    B33 --> B4
    B4 --> B5
```

## Context

[[ADR_004_A2A_Read_for_Deal_Owners]] covers reads across applications. Deal Owners also need to change things in another application, for example correcting a client's address in onboarding while they are working in App 2.

Earlier decisions limit how that change can happen:

- The agent never writes to the Onboarding backend. Values reach it only through the form's existing autosave and validation (D3).
- Form changes go through the Form Bridge, which exists only while the form is open in a browser (D5).
- A human reviews and confirms everything before submission (D8).
- The agent acts as the signed-in user and has no identity of its own (D9).

During an A2A request nobody has App 1's form open, so the bridge isn't there and the write cannot happen yet. The change has to be prepared now and applied once a human opens the form. In the meantime someone else may edit the same form, so the prepared change has to know what it was based on.

## Components

### Component diagram

```mermaid
graph TD
    DO([Deal Owner])

    subgraph APP2[App 2]
        direction TB
        AG2[App 2 agent]
        AC2[A2A client<br/>delegated token and trace ID]
        AG2 --> AC2
    end

    subgraph APP1S[App 1 Agent service]
        direction TB
        EP[A2A entry point<br/>checks caller and role]
        AG1[App 1 agent<br/>LLM]
        RT[Backend READ tools<br/>as the Deal Owner]
        ST[(Agent store<br/>pending Suggestion Sets<br/>base_version, expiry)]
        EP --> AG1
        AG1 --> RT
        AG1 --> ST
    end

    subgraph APP1B[App 1 browser, part B only]
        direction TB
        W[Chat widget]
        FB[Form Bridge]
        F[Onboarding form]
        W <--> FB <--> F
    end

    subgraph APP1BE[App 1 Onboarding backend]
        direction TB
        RA[Read APIs<br/>record, schema, draft and version]
        AU[Autosave and validation<br/>existing]
        FR[(Form record<br/>with draft version)]
        RA --> FR
        AU --> FR
    end

    DO --> AG2
    AC2 <-->|part A: A2A task, then completed + link| EP
    RT -->|part A: reads only| RA
    ST <-->|part B: pending Suggestion Sets?| W
    DO -.->|part B: opens the link| F
    F -->|part B: existing autosave| AU
```

### What each component does

| Component | Owner | Does | Never does |
|---|---|---|---|
| App 2 agent | App 2 team | Sends the change as an A2A task and shows the Deal Owner the result and link | Write to App 1 or read App 1's backend |
| A2A entry point | App 1 team | Checks the delegated token and the Deal Owner role, then passes the task to App 1's agent | Accept a task from a client session |
| App 1 agent | App 1 team | Finds the record, reads the schema, draft and version, builds the Suggestion Set, and serves pending sets to the widget later | Write to App 1's backend (D3) |
| Backend READ tools | App 1 team | Read only records the Deal Owner may see, as the Deal Owner | Let the model pick an arbitrary record ID |
| Agent store | App 1 team | Holds pending Suggestion Sets with their base version and expiry | Act as the source of truth for form values |
| Chat widget | App 1 team | Loads pending sets, checks the version, applies the set or shows a conflict | Make permission decisions (D4) |
| Form Bridge | Platform team | Applies values with `setValues` and returns a validation result per field | Expose anything beyond the form's own state |
| Autosave and validation | Platform team | Saves the value exactly as it saves typed values, and bumps the draft version | Treat AI-filled values differently, apart from the AI-filled tag (D7) |

## The flow, step by step

### Part A: preparing the change

```mermaid
sequenceDiagram
    autonumber
    actor DO as Deal Owner
    participant A2 as App 2 agent
    participant EP as App 1 A2A entry point
    participant A1 as App 1 agent
    participant RT as App 1 READ tools
    participant OB as App 1 Onboarding backend
    participant ST as App 1 agent store

    DO->>A2: "Update [Client Company]'s registered address to [New Registered Address]"
    A2->>EP: A2A task: update registered address, client, value, delegated token, trace ID
    EP->>EP: Check token, role is Deal Owner, audience is App 1
    EP->>A1: Goal and context
    A1->>RT: Find the client's onboarding record
    RT->>OB: Read as the Deal Owner
    OB-->>RT: Matching record
    A1->>RT: Read schema, saved draft and its version
    RT->>OB: Read as the Deal Owner
    OB-->>RT: Schema, draft, version v17
    A1->>A1: Build Suggestion Set, base_version v17, expires in 7 days
    A1->>ST: Save as pending
    Note over A1,OB: Nothing is written to App 1's backend
    A1-->>EP: Draft ready
    EP-->>A2: completed: "Draft ready, review here" + link
    A2-->>DO: Message + link
```

### Part B: applying the change

```mermaid
sequenceDiagram
    autonumber
    actor DO as Deal Owner
    participant F as App 1 form
    participant W as Chat widget
    participant A1 as App 1 agent
    participant FB as Form Bridge
    participant OB as App 1 Onboarding backend

    DO->>F: Open the link and sign in to App 1
    F->>OB: Load the draft (existing flow)
    OB-->>F: Draft, version
    W->>A1: Any pending Suggestion Sets for this record?
    A1-->>W: Pending set, base_version v17
    W->>FB: Read the current draft version
    alt Form still at v17
        W->>FB: setValues(Suggestion Set)
        FB-->>W: Validation result per field
        FB-->>DO: Field filled, highlighted "unreviewed"
    else Form changed since v17
        W-->>DO: CONFLICT: "Current [Current Registered Address], Suggested [New Registered Address], pick one"
        DO->>W: Picks a value
        W->>FB: setValues(picked value)
    end
    FB->>OB: Existing autosave, value tagged AI-filled
    W->>A1: Mark the Suggestion Set applied or discarded
    DO->>F: Review, then Submit
    F-->>DO: Confirm-on-submit list with sources
    DO->>F: Confirm
    F->>OB: Submit with confirmation record
```

## The deferred Suggestion Set

### What it holds

A proposed shape, extending the Suggestion Set in [[ADR_003_In_App_Form_Filling_with_Suggestion_Sets]]:

```json
{
  "suggestion_set_id": "ss_0042",
  "record": "[Application ID]",
  "status": "pending",
  "base_version": "v17",
  "created_at": "2026-12-21T12:00:00+08:00",
  "expires_at": "2026-12-28T12:00:00+08:00",
  "requested_by": {
    "user": "[Deal Owner ID]",
    "via": "app2",
    "a2a_task_id": "task_0042",
    "trace_id": "trace_0042"
  },
  "items": [
    {
      "field_id": "company.registered_address",
      "value": "[New Registered Address]",
      "source": "requested by Deal Owner via App 2"
    }
  ]
}
```

### Lifecycle

```mermaid
stateDiagram-v2
    direction TB
    [*] --> Pending: Built in part A and saved in the agent store
    Pending --> Applied: Form opened, still at base_version
    Pending --> Conflict: Form opened, version has moved on
    Pending --> Expired: Not applied within 7 days
    Conflict --> Applied: Human picks the suggested value
    Conflict --> Discarded: Human keeps the current value
    Applied --> Confirmed: Human confirms at submit
    Applied --> Discarded: Human undoes it
    Confirmed --> [*]
    Discarded --> [*]
    Expired --> [*]
```

## Options considered

| Option | Description | Outcome |
|---|---|---|
| A. App 2 writes to App 1 | App 2's agent calls App 1's backend | Rejected. Breaks application ownership ([[ADR_001_A2A_over_MCP_Mesh]]). |
| B. App 1 writes the draft at A2A time | A new write endpoint saves the change into the draft straight away | Rejected in D3. Needs backend changes from another team, and the change lands in the form record with no human present. |
| C. Prepare now, apply later through the bridge | Suggestion Set in App 1's agent store, applied when a human opens the form | Chosen |
| D. Apply later with no version check | Last write wins when the form opens | Rejected. Would silently overwrite changes made since the suggestion was prepared. |
| E. No cross-application writes | Tell the Deal Owner to make the change in App 1 by hand | Rejected. Loses most of the value of A2A for Deal Owners. |

## Rules

1. Preparing a change writes only to App 1's agent store. App 1's backend receives the change only through the form's existing autosave (D3).
2. Every deferred Suggestion Set records the `base_version` it was built on and an expiry.
3. When the form's version has moved past `base_version`, the widget shows a conflict and a human chooses. It never overwrites silently.
4. Expired Suggestion Sets are never applied.
5. The link in the A2A result is a plain link to App 1's form. It carries no login or token, and the user signs in to App 1 as usual.
6. When the form opens, the widget gets only the Suggestion Sets the signed-in user may see for that record.
7. Applied values are tagged AI-filled, show as "unreviewed", and appear in the confirm-on-submit list with the source "requested by Deal Owner via App 2" (D7, D8).
8. The A2A task is `completed` once the draft is ready. Applying and confirming happen later, inside App 1.
9. The version check in the browser exists to help the user. Permission and validation are still enforced by App 1's backend on autosave and submit.

## Consequences

### What we gain

- Deal Owners can request changes in another application without switching apps.
- No new write path into App 1's backend. The change goes in exactly as in the MVP.
- A human always sees and confirms the change in the application that owns the data.
- Changes made since the suggestion was prepared are never lost silently.
- Every change can be traced back to the Deal Owner, App 2 and the A2A task that requested it.

### Costs and risks

| Cost or risk | Mitigation |
|---|---|
| The change isn't in App 1 until a human opens the form | Stated in the A2A result ("Draft ready, review here"). App 2 should not tell the Deal Owner the change is done. |
| Any edit to the form bumps the version, so an unrelated change can trigger a conflict | Also store the field's value at `base_version`, so the widget can show a conflict only when this field changed (see open questions) |
| Pending sets pile up if nobody opens the form | 7-day expiry, with expired sets ignored |
| Two pending sets may target the same field | Show them together and let the human choose (see open questions) |
| A browser can be tampered with, including the version check | The check is a convenience for the user. The backend still validates on autosave and submit (D4). |
| Depends on autosave keeping a draft version | Confirm with the platform team that the draft record has a version number that every save increases |

## Open questions

- [ ] Should the conflict check compare the whole draft version, or the value of each field at `base_version`?
- [ ] Who may apply a pending set: only the Deal Owner who asked, any Deal Owner on the record, or also the client? Should a client ever see a change a Deal Owner prepared?
- [ ] What happens when two pending sets target the same field?
- [ ] Should App 2 or the Deal Owner be told when a set expires, is applied, or is discarded?
- [ ] Is 7 days the right expiry for every kind of change?
- [ ] Which kinds of change may be requested over A2A, and are any fields off limits?
- [ ] Does the draft record already carry a version number that increases on every autosave?

> [!warning] PDPA review
> This flow sends client data, such as [Client Company] and its registered address, from App 2 to App 1 and stores it in App 1's agent store for up to 7 days before a human applies it. Compliance must review sharing client data between applications, retention of pending and expired Suggestion Sets, and any cross-border transfer to model providers.

## Related documents

- [[ADR_001_A2A_over_MCP_Mesh]]
- [[ADR_003_In_App_Form_Filling_with_Suggestion_Sets]]
- [[ADR_004_A2A_Read_for_Deal_Owners]]
- [[Onboarding_Assistant_Design_Decisions]]
- [[Project_One_Pager]]

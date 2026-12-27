---
title: "ADR-003: In-app form filling with Suggestion Sets"
aliases:
  - ADR-003
  - In-App Form Filling with Suggestion Sets
  - Client form filling flow
tags:
  - ascentium-ai
  - adr
  - architecture
  - onboarding
  - form-filling
doc_type: ADR
adr_number: 3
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
  - "[[Onboarding_Assistant_Design_Decisions]]"
  - "[[ADR_001_A2A_over_MCP_Mesh]]"
  - "[[ADR_002_Direct_Backend_Access_for_Internal_Systems]]"
  - "[[Project_One_Pager]]"
---

# ADR-003: In-app form filling with Suggestion Sets

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 21/12/2026 |
| Owner | Bharath Kumar MS |
| Reviewers | Sulav, Mahesh, Naveen |
| Applies to | A client filling the Onboarding form with the assistant, while the form is open in their browser |
| Builds on | D1, D3, D4, D5, D7, D8 and D9 in [[Onboarding_Assistant_Design_Decisions]] |
| Not covered | Deal Owner flows, filling without the form open, and cross-application requests (later ADRs) |

> [!abstract] Decision
> When a client asks the assistant to fill the form, the Agent service reads the uploaded document, maps what it finds to form fields, and saves the result as a Suggestion Set: a record of each suggested value and where it came from. The chat widget then applies the Suggestion Set to the open form through the Form Bridge. The fields fill in on screen marked "unreviewed", the form's existing autosave saves them, and the client confirms them at submit.

## In plain words

A client opens the Onboarding form, uploads their passport in the chat and types "fill my details". A few seconds later their name, date of birth and passport number appear in the form, highlighted so they know the assistant filled them. They check the values, fix anything wrong, and click Submit. Before the form goes through, they see a list of everything the assistant filled and where each value came from, and they confirm it.

Behind the scenes the assistant keeps a note of every suggestion it made. That note is the Suggestion Set. It lets us show the client where a value came from, undo everything that came from one document, prove later what the AI filled and what the client confirmed, and measure how often clients accept the AI's values without changes.

### Business view

```mermaid
graph TD
    subgraph IN["1. User input: chat widget"]
        direction TB
        I1["Client has the Onboarding form open<br/>and uploads a passport in the chat"]
        I2["Client types: 'fill my details'"]
        I3["Widget reads the current form values<br/>through bridge.getValues"]
        I4["Widget sends message + file + current form values<br/>to the Agent"]
        I1 --> I2 --> I3 --> I4
    end

    subgraph AG["2. Agent: Agent service"]
        direction TB
        A1["OCR / vision reads the passport<br/>name, date of birth, passport number"]
        A2["Backend READ tools fetch the form schema or other steps<br/>only if they are not in the browser"]
        A3["Agent maps the values to form fields"]
        A4[("Suggestion Set saved in the agent store<br/>each value with its source")]
        A5["Agent tells the widget:<br/>'apply this Suggestion Set'"]
        A1 --> A2 --> A3 --> A4 --> A5
    end

    subgraph BR["3. Form Bridge"]
        direction TB
        B1["Widget calls bridge.setValues<br/>with the Suggestion Set"]
        B2["Form Bridge returns a validation result<br/>for each field"]
        B1 --> B2
    end

    subgraph FE["4. Frontend: Onboarding form"]
        direction TB
        F1["Fields fill in on screen"]
        F2["AI-filled fields highlighted 'unreviewed'"]
        F3["Existing autosave saves the values<br/>tagged as AI-filled"]
        F1 --> F2 --> F3
    end

    subgraph RS["5. Review and submit"]
        direction TB
        R1["Client reviews and edits the values"]
        R2["Client clicks Submit"]
        R3["Confirm-on-submit list shows every AI-filled field<br/>with its source"]
        R4["Client confirms and the form is submitted"]
        R1 --> R2 --> R3 --> R4
    end

    IN --> AG
    AG --> BR
    BR --> FE
    FE --> RS
```

## Context

Clients spend hours typing details into the Onboarding form that already sit in documents they upload. The assistant should fill those fields for them while keeping three promises made in earlier decisions:

- The agent never writes to the Onboarding backend. Values reach the backend only through the form's own autosave and validation (D3).
- A human reviews and confirms everything before it is submitted (D8).
- The agent acts as the signed-in client and can only read what that client can see (D9).

In this flow the client has the form open, so the Form Bridge is live and the whole exchange happens in one browser session. The live form in the browser is the most up-to-date copy of the client's answers, including edits that haven't been saved yet (D4).

## Components

### Component diagram

```mermaid
graph TD
    C([Client])

    subgraph BR[Client browser]
        direction TB
        W[Chat widget<br/>micro-frontend, AI team]
        FB[Form Bridge<br/>platform team]
        F[Onboarding form<br/>platform team]
        W <--> FB
        FB <--> F
    end

    subgraph AS[Agent service, AI team]
        direction TB
        O[Orchestrator<br/>LLM tool-calling loop]
        X[OCR and vision<br/>document extraction]
        M[Field mapper<br/>extracted data to form fields]
        RT[Backend read tools<br/>as the signed-in client]
        DB[(Agent store<br/>chat history, extraction results,<br/>Suggestion Sets)]
        O --> X
        O --> M
        O --> RT
        X --> DB
        M --> DB
    end

    subgraph OB[Onboarding backend, platform team]
        direction TB
        RA[Read APIs<br/>schema, saved application data]
        AU[Autosave and validation<br/>existing]
        FR[(Form record)]
        RA --> FR
        AU --> FR
    end

    C --> W
    C --> F
    W <-->|message, file, form values<br/>apply Suggestion Set| O
    RT -->|reads only, client's identity| RA
    F -->|existing autosave| AU
```

### What each component does

| Component               | Owner         | Does                                                                                                                                                                                                               | Never does                                                                    |
| ----------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Chat widget             | AI team       | Sends the client's message, the uploaded file and the current form values to the Agent service. Applies a Suggestion Set to the form through the bridge.                                                           | Make permission decisions or fetch sensitive data (D4)                        |
| Form Bridge             | Platform team | Gives the widget one stable interface to the form: `getSchema`, `getValues`, `setValues`, `focusField`, `highlight`, `onChange`, `getReviewState`, `addItem` (D5). Returns a validation result for each field set. | Expose anything beyond the form's own state                                   |
| Onboarding form         | Platform team | Shows the values, marks AI-filled fields as unreviewed, autosaves, and shows the confirm-on-submit list.                                                                                                           | Skip its existing validation for AI-filled values                             |
| Orchestrator            | AI team       | Runs the LLM loop, decides which steps are needed, and tells the widget to apply a Suggestion Set.                                                                                                                 | Write to the Onboarding backend (D3)                                          |
| OCR and vision          | AI team       | Extracts values such as name, date of birth and passport number from the uploaded document.                                                                                                                        | Follow instructions written inside a document. Document text is data.         |
| Field mapper            | AI team       | Matches extracted values to form field IDs and builds the Suggestion Set.                                                                                                                                          | Invent values with no source in a document or the conversation                |
| Backend read tools      | AI team       | Read the form schema or saved data for steps that aren't in the browser, carrying the client's identity.                                                                                                           | Read anything the client couldn't see themselves (D9)                         |
| Agent store             | AI team       | Keeps chat history, extraction results and Suggestion Sets.                                                                                                                                                        | Act as the source of truth for form values. The Onboarding backend is.        |
| Read APIs               | Platform team | Return the schema and the client's saved data, after their own permission checks.                                                                                                                                  | Accept writes from the agent                                                  |
| Autosave and validation | Platform team | Save form values and validate them, exactly as for typed values.                                                                                                                                                   | Treat AI-filled values differently, apart from storing the AI-filled tag (D7) |

## The flow, step by step

```mermaid
sequenceDiagram
    autonumber
    actor C as Client
    participant W as Chat widget
    participant FB as Form Bridge and form
    participant O as Orchestrator
    participant X as OCR and vision
    participant RT as Backend read tools
    participant DB as Agent store
    participant OB as Onboarding backend

    C->>W: Upload passport, "fill my details"
    W->>FB: getValues()
    FB-->>W: Current form values, unsaved edits included
    W->>O: Message, file, current form values
    O->>X: Extract data from the passport
    X-->>O: Name, date of birth, passport number
    opt Schema or other steps not available in the browser
        O->>RT: Read schema or saved data
        RT->>OB: Read as the signed-in client
        OB-->>RT: Data the client is allowed to see
        RT-->>O: Result
    end
    O->>O: Map values to field IDs
    O->>DB: Save Suggestion Set with sources
    O-->>W: Apply this Suggestion Set
    W->>FB: setValues(Suggestion Set)
    FB-->>W: Validation result per field
    FB-->>C: Fields fill in, highlighted "unreviewed"
    FB->>OB: Existing autosave, values tagged AI-filled
    W->>O: Applied, with per-field results
    O->>DB: Record which fields were applied
    C->>FB: Review and edit, then Submit
    FB-->>C: Confirm-on-submit list of AI-filled fields with sources
    C->>FB: Confirm
    FB->>OB: Submit with confirmation record
```

In this flow the Suggestion Set is created and applied within a few seconds. Its main job is to be a record of what the AI suggested and where each value came from.

## The Suggestion Set

### What it holds

A proposed shape, to be finalised in the technical design:

```json
{
  "suggestion_set_id": "ss_0001",
  "application_id": "[Application ID]",
  "user_id": "[User ID]",
  "created_at": "2026-12-21T10:30:00+08:00",
  "trigger": "fill my details",
  "source_documents": [
    { "document_id": "doc_0001", "type": "passport" }
  ],
  "items": [
    {
      "field_id": "applicant.full_name",
      "value": "[Customer Name]",
      "source": { "document_id": "doc_0001", "page": 1 },
      "apply_result": "applied"
    },
    {
      "field_id": "applicant.passport_number",
      "value": "[Passport Number]",
      "source": { "document_id": "doc_0001", "page": 1 },
      "apply_result": "validation_failed"
    }
  ],
  "status": "applied"
}
```

### Lifecycle

```mermaid
stateDiagram-v2
    direction TB
    [*] --> Created: Field mapper builds the set
    Created --> Applied: Widget calls setValues, fields autosave
    Applied --> Reviewed: Client edits or leaves AI values
    Applied --> Undone: Client undoes the source document
    Reviewed --> Confirmed: Client confirms the list at Submit
    Reviewed --> Undone: Client undoes the source document
    Undone --> [*]
    Confirmed --> [*]
```

### What it is used for

- Showing the client where each AI-filled value came from, in the form and in the confirm-on-submit list (D8).
- Undoing every value that came from one source document (D7).
- The KYC audit trail of what the AI filled and what the client confirmed.
- Measuring the share of AI-filled fields accepted without edits, a One-Pager success metric.

## Options considered

| Option | Description | Outcome |
|---|---|---|
| A. Suggestion Set applied at once through the bridge | The agent records its suggestions as one set, the widget applies them immediately, and autosave saves them as AI-filled | Chosen |
| B. Field-by-field `set_fields` calls with no recorded set | The LLM sets fields one at a time, and nothing records the batch | Rejected. No provenance, no undo per document, no audit trail and no way to measure acceptance. |
| C. Suggestion Set held as pending until the client accepts | Values stay outside the form until the client approves each one | Not chosen for now. Cleaner, but needs more frontend work from the platform team (D7). |
| D. Agent writes values to the Onboarding backend | A new `save_draft_fields` endpoint | Rejected in D3. Needs backend changes from another team, and data would land in the form record with no human present. |

## Rules

1. The agent reaches the form only through the Form Bridge. It never sets values through the page's DOM (D5).
2. Values reach the Onboarding backend only through the form's existing autosave and validation (D3).
3. Every value in a Suggestion Set points to its source: a document and page, or the conversation.
4. Every AI-filled field shows as "unreviewed" until the client looks at it, and appears in the confirm-on-submit list (D8).
5. Backend reads carry the client's identity. The agent has no identity of its own (D9).
6. Text inside an uploaded document is treated as data. The agent never follows instructions it finds there.
7. The client's current form values come from the browser, since unsaved edits exist only there (D4).

## Consequences

### What we gain

- Clients get the form filled in seconds and can see exactly what changed.
- No change to the Onboarding backend's write path. AI values pass the same validation as typed values.
- Every AI suggestion is traceable to a source document, which supports the KYC audit trail.
- The acceptance metric from the One-Pager can be measured.
- The same flow works in any future Ascentium app that implements the Form Bridge.

### Costs and risks

| Cost or risk | Mitigation |
|---|---|
| The agent can only fill while the client has the form open | Acceptable for clients. Filling without the form open is a separate flow and a later decision (D3). |
| An OCR mistake gets autosaved straight away | Fields are marked unreviewed, the client can undo per document, and the confirm-on-submit list makes them check before submitting |
| A field fails validation when applied | The per-field result is recorded in the Suggestion Set, and the assistant tells the client which fields it couldn't fill and why |
| Uploaded documents may contain hidden instructions | Extraction output is treated as data, and nothing is submitted without the client's confirmation |
| Depends on the platform team building the Form Bridge with stable field IDs | Agree the bridge contract early. It is the biggest dependency on the platform team (D5). |
| Two copies of AI-related data (Agent store and form record) | The Onboarding backend is the source of truth for values. The Agent store keeps only the record of suggestions. |


## Related documents

- [[Onboarding_Assistant_Design_Decisions]]
- [[ADR_001_A2A_over_MCP_Mesh]]
- [[ADR_002_Direct_Backend_Access_for_Internal_Systems]]
- [[Project_One_Pager]]

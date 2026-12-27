---
title: "ADR-002: Use direct backend access for an assistant's internal systems"
aliases:
  - ADR-002
  - Direct Backend Access for Internal Systems
tags:
  - ascentium-ai
  - adr
  - architecture
  - security
  - mcp
doc_type: ADR
adr_number: 2
project: Ascentium AI
status: Accepted
version: "0.1"
owner: Bharath Kumar MS
deciders:
  - Mahesh
reviewers:
  - Sulav
  - Mahesh
  - Naveen
created: 2026-12-18
related:
  - "[[Project_One_Pager]]"
  - "[[ADR_001_A2A_over_MCP_Mesh]]"
  - "[[PRD_Ascentium_AI_Onboarding_Assistant]]"
---

# ADR-002: Use direct backend access for an assistant's internal systems

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 18/12/2026 |
| Owner | Bharath Kumar MS |
| Reviewers | Sulav, Mahesh, Naveen |
| Applies to | How the Onboarding assistant (and later every Ascentium assistant) reads and writes the systems inside its own application |
| Does not cover | Communication between applications (see [[ADR_001_A2A_over_MCP_Mesh]]) |

> [!abstract] Decision
> An assistant reaches its own application's systems through ordinary backend functions that the application team writes and controls. These functions use parameterized queries on curated read-only views, or the system's existing internal API. We will not wrap private systems in MCP servers, and the LLM never gets direct database access or free-form SQL.

## Context

The Onboarding assistant needs data from several places to do its job: the Onboarding database (application records, form drafts, uploaded documents), and connected internal systems such as the admin tracking portal, a CRM or a document repository. These systems do not have assistants of their own. They are passive sources that the Onboarding assistant uses as part of its own work.

Some of these sources are privileged. The tracking portal, for example, is open to administrators only, yet a client may reasonably ask the assistant "what stage is my application at?". The assistant needs to answer with a status the client is allowed to see, without exposing reviewer notes, fraud flags or staff identifiers that sit in the same records.

Two groups of users reach these sources through the assistant:

- Clients, who may only see their own applications
- Deal Owners, who may see the applications they already have access to in Onboarding, including ones they are filling in on a client's behalf

### Requirements that drive the decision

1. The model must not decide which records a user may see. Ownership and permission checks run in deterministic code.
2. Fields that a user must not see are removed before results reach the model, since anything the model sees can end up in its answer.
3. Privileged sources are read with a dedicated, least-privilege service identity. The assistant never inherits administrator rights.
4. Assistant tools can write drafts only. Final submission stays a human action in the application UI.
5. Every access is audited: user, service identity, records touched, purpose, time and outcome.
6. Latency stays low, since the assistant runs inside an interactive form.
7. The team should not run extra services that add no value for the MVP.

## Options considered

### Option A: An MCP server for each internal system

Wrap the Onboarding database, tracking portal and other systems in MCP servers, and let the assistant act as an MCP client. MCP gives a standard way for independent clients to discover and reuse tools. Here there is one consumer, the Onboarding assistant, so the extra protocol layer adds a service to deploy, secure and monitor, plus a network hop, while all authorization logic still has to be written inside each server.

### Option B: Direct backend functions

The assistant's tools are functions in the Onboarding backend. Each function takes only the inputs the model is allowed to supply, resolves the user's identity and allowed records from the server session, runs a fixed query or calls an existing internal API, filters the result, writ es an audit record and returns applicant-safe data.

### Option C: Give the LLM database access

Let the model write SQL (text-to-SQL) against the database, or call generic data endpoints with record IDs of its choosing. This is the fastest to prototype. It puts row ownership and field filtering in the hands of the model, and a prompt injection or a plain mistake could return another client's data.

## Decision

We chose Option B. Option C is rejected for security reasons. Option A is deferred until a real need for shared, discoverable tools appears (see "When to revisit").

Within Option B, the backend function picks the access method that fits the source:

| Access method | Use it when | Notes |
|---|---|---|
| Parameterized query on a curated read-only view | The data sits in a stable database and only the Onboarding app needs it | The view exposes only applicant-safe columns. The database login can read that view and nothing else. |
| Existing internal REST API | The source system computes status at runtime, spans several stores, or owns business logic we should not copy | The API call is made with a service identity and the result is filtered before it reaches the model. |
| Dedicated write function | The assistant needs to save a draft | Writes only to draft fields, sets state to `PENDING_REVIEW`, and cannot submit. |

## How a tool call works

```mermaid
graph TD
    U[Deal Owner] --> UI[Onboarding app UI]
    UI --> AS[Onboarding assistant: LLM + orchestration]
    AS -->|tool call with model-supplied inputs only| TL[Backend tool function]
    TL --> SC[Resolve user and allowed application IDs from the session]
    SC --> Q{Source}
    Q -->|database| V[(Curated read-only view)]
    Q -->|runtime status| API[Existing internal API]
    Q -->|admin-only system| TP[(Tracking portal view, read-only service identity)]
    V --> F[Filter fields and redact]
    API --> F
    TP --> F
    F --> AU[Write audit record]
    AU --> AS
```

### Example: applicant-safe status from the admin tracking portal

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Onboarding assistant
    participant B as Backend tool function
    participant T as Tracking portal view
    participant L as Audit log
    C->>A: What stage is my application at?
    A->>B: get_application_status()
    B->>B: Read user from session, look up allowed application_ids
    B->>T: Fixed query, application_id bound as a parameter
    T-->>B: stage, last_updated, missing_items
    B->>B: Drop admin-only fields
    B->>L: user, service identity, record, purpose, time, outcome
    B-->>A: Applicant-safe status
    A-->>C: Your application is at document review. Proof of address is still missing.
```

The model never supplies the `application_id`. If a user has more than one application, the tool returns the list of the user's own applications and the model asks the user to pick one; the backend checks the choice against that list again.


## Rules for every assistant tool

1. The backend works out who the user is and which records they may touch. The model cannot pass user IDs, roles or unchecked record IDs.
2. Queries are fixed and parameterized. No string-built SQL and no model-written queries.
3. Each privileged source has its own read-only service identity with access to the curated view or API only. Credentials live in a secret store, never in prompts or code.
4. Admin-only fields (internal reviewer notes, fraud flags, staff identifiers) are removed in code before the result reaches the model.
5. Write tools can only create or update drafts. The submit endpoint is not a tool.
6. Every call writes an audit record.
7. Tool outputs are treated as data. Text inside a record or an uploaded document is never followed as an instruction.

The same rules apply to tools that call outside services, such as the auto-search capability: the backend function strips client personal data from the query before it leaves Ascentium's systems.

## Consequences

### What we gain

- Low latency and no extra service to run for the MVP.
- Access control and redaction sit in code and database permissions, where they can be tested and reviewed.
- Each internal system keeps its own business logic, because we reuse its API where one exists.
- These backend functions can later serve as the deterministic fast path at the A2A ingress described in [[ADR_001_A2A_over_MCP_Mesh]], so known reads from other applications skip the LLM.


## Related documents

- [[Project_One_Pager]]
- [[ADR_001_A2A_over_MCP_Mesh]]
- [[PRD_Ascentium_AI_Onboarding_Assistant]]

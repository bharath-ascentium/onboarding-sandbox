---
title: "ADR-004: A2A read for Deal Owners across applications"
aliases:
  - ADR-004
  - A2A Read for Deal Owners
  - Cross-application read flow
tags:
  - ascentium-ai
  - adr
  - architecture
  - a2a
  - deal-owner
doc_type: ADR
adr_number: 4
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
  - "[[ADR_002_Direct_Backend_Access_for_Internal_Systems]]"
  - "[[ADR_003_In_App_Form_Filling_with_Suggestion_Sets]]"
  - "[[Onboarding_Assistant_Design_Decisions]]"
  - "[[Project_One_Pager]]"
---

# ADR-004: A2A read for Deal Owners across applications

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 21/12/2026 |
| Owner | Bharath Kumar MS |
| Reviewers | Sulav, Mahesh, Naveen |
| Phase | After the MVP. A2A is out of scope for the first release. |
| Applies to | A Deal Owner in one Ascentium application asking for information that another application owns |
| Builds on | [[ADR_001_A2A_over_MCP_Mesh]], [[ADR_002_Direct_Backend_Access_for_Internal_Systems]], D9 in [[Onboarding_Assistant_Design_Decisions]] |
| Not covered | Cross-application actions and drafts, the delegated identity design, the agent registry (later ADRs) |

> [!abstract] Decision
> When a Deal Owner in App 2 asks for information that App 1 owns, App 2's agent sends an A2A task to App 1 and never touches App 1's database or APIs. App 1's A2A entry point checks the caller, then routes the task. A simple, known question takes the fast path, which calls a backend read function directly with no LLM. A question that needs judgement takes the slow path, where App 1's agent decides which read tools to call. Either way, App 1 reads only the records this Deal Owner may see, removes admin-only fields, and returns a result. If the request is ambiguous, App 1 answers `input-required` and App 2 passes the question to the Deal Owner.

## In plain words

A Deal Owner is working in App 2 and asks the assistant: "What's the onboarding status of [Client Company]?" The onboarding data lives in App 1, so App 2's assistant asks App 1's assistant instead of looking it up itself. App 1 checks that the person asking is a Deal Owner, finds the client among the records that Deal Owner is allowed to see, and replies: "At document review. Proof of address missing." App 2 shows that answer to the Deal Owner.

If App 1 finds two clients with that name, it asks "Which one?", and App 2 puts that question to the Deal Owner.

For common questions like "what's the status?", App 1 answers straight from its database without running an AI model, so the answer is fast and cheap. The AI model runs only when the question needs judgement.

Nobody has App 1's form open in this flow, so the Form Bridge plays no part. Everything here is a backend read.

### Business view

```mermaid
graph TD
    subgraph Q["1. Deal Owner asks in App 2"]
        direction TB
        Q1["Deal Owner in App 2:<br/>'What's the onboarding status of [Client Company]?'"]
    end

    subgraph T["2. App 2 agent sends an A2A task"]
        direction TB
        T1["App 2 agent sees the answer lives in App 1"]
        T2["Sends A2A task to App 1:<br/>goal: get onboarding status<br/>client: [Client Company]"]
        T1 --> T2
    end

    subgraph E["3. App 1 A2A entry point decides"]
        direction TB
        E1["Checks the caller is a Deal Owner<br/>and the request is meant for App 1"]
        E2{"Simple, known question?"}
        E3["FAST PATH<br/>calls a backend read function directly<br/>no LLM"]
        E4["SLOW PATH<br/>App 1 agent (LLM) decides<br/>which read tools to call"]
        E1 --> E2
        E2 -->|Yes| E3
        E2 -->|No, needs judgement| E4
    end

    subgraph R["4. App 1 backend READ tools"]
        direction TB
        R1["Read curated views / existing App 1 APIs"]
        R2["Find the client among the records<br/>this Deal Owner may see"]
        R3["Strip admin-only fields"]
        R1 --> R2 --> R3
    end

    subgraph A["5. App 1 sends the A2A result"]
        direction TB
        A1{"How many matching clients?"}
        A2["One: result<br/>'At document review. Proof of address missing.'"]
        A3["Two or more: input-required<br/>'Which one?'"]
        A1 -->|One| A2
        A1 -->|Two or more| A3
    end

    subgraph S["6. App 2 agent shows it to the Deal Owner"]
        direction TB
        S1["Shows the status"]
        S2["Or asks the Deal Owner 'Which one?'<br/>and sends the answer back to App 1"]
    end

    Q --> T
    T --> E
    E3 --> R
    E4 --> R
    R --> A
    A2 --> S1
    A3 --> S2
```

## Context

[[ADR_001_A2A_over_MCP_Mesh]] chose A2A for traffic between applications: a calling assistant sends a goal, and the assistant that owns the data decides how to answer. This ADR describes the first and most common use of that channel, a read.

Three facts shape the design:

- Only Deal Owners (InCorp_SG and CorpSec staff) may use A2A. Clients never can.
- A Deal Owner may see in App 1 whatever they already have access to in App 1. The assistant never widens that.
- Most cross-application questions are simple and repeat often ("what's the status?", "what's missing?"). Running an LLM in both applications for each of them would add cost and delay, which ADR_001 listed as the main price of choosing A2A.

## Components

### Component diagram

```mermaid
graph TD
    DO([Deal Owner])

    subgraph APP2[App 2]
        direction TB
        UI2[App 2 chat widget]
        AG2[App 2 agent<br/>LLM tool-calling loop]
        AC2[A2A client<br/>sends tasks, attaches identity and trace ID]
        UI2 --> AG2 --> AC2
    end

    subgraph SH[Shared services]
        direction TB
        REG[(Agent registry<br/>which app owns which capability)]
        IDP[Identity provider<br/>short-lived delegated tokens]
    end

    subgraph APP1[App 1]
        direction TB
        EP[A2A entry point<br/>checks caller, role, audience, then routes]
        FP[Fast path<br/>fixed read functions, no LLM]
        AG1[App 1 agent<br/>LLM, slow path only]
        RT[Backend READ tools<br/>as the Deal Owner]
        RD[Redaction<br/>removes admin-only fields]
        CV[(Curated read-only views)]
        API[Existing App 1 APIs]
        AUD[(Audit log)]
        EP -->|known question| FP
        EP -->|needs judgement| AG1
        FP --> RT
        AG1 --> RT
        RT --> CV
        RT --> API
        RT --> RD
        EP --> AUD
    end

    DO --> UI2
    AC2 -.->|find App 1| REG
    AC2 -.->|get delegated token| IDP
    AC2 -->|A2A task| EP
    EP -->|A2A result or input-required| AC2
```

### What each component does

| Component | Owner | Does | Never does |
|---|---|---|---|
| App 2 agent | App 2 team | Works out that App 1 owns the answer, sends an A2A task with a typed goal, shows the result or passes on App 1's question | Read App 1's database or APIs |
| A2A client (App 2) | App 2 team | Finds App 1 in the registry, gets a delegated token for the Deal Owner, attaches a trace ID | Forward the Deal Owner's App 2 session cookie or an App 2-only token |
| Agent registry | Shared | Lists which application owns which capability and where its A2A endpoint is | Decide who may call whom |
| Identity provider | Shared | Issues short-lived tokens that name the Deal Owner as the user and App 2's agent as the actor, for App 1 only | Grant permissions the Deal Owner doesn't already have in App 1 |
| A2A entry point (App 1) | App 1 team | Checks the token, confirms a Deal Owner role, routes to the fast or slow path, writes an audit record | Accept a task from a client session |
| Fast path | App 1 team | Answers known questions with a fixed, authorized read function and no LLM | Handle anything outside its list of known questions |
| App 1 agent | App 1 team | Handles questions that need judgement by choosing which read tools to call | Write anything in this flow |
| Backend READ tools | App 1 team | Query curated views or existing APIs, limited to records this Deal Owner may see | Let the model choose an arbitrary record ID ([[ADR_002_Direct_Backend_Access_for_Internal_Systems]]) |
| Redaction | App 1 team | Removes admin-only fields such as reviewer notes, fraud flags and staff identifiers | Leave filtering to the LLM |

## The flow, step by step

```mermaid
sequenceDiagram
    autonumber
    actor DO as Deal Owner
    participant A2 as App 2 agent
    participant ID as Identity provider
    participant EP as App 1 A2A entry point
    participant FP as Fast path
    participant A1 as App 1 agent (LLM)
    participant RT as App 1 READ tools
    participant DB as Curated views / App 1 APIs

    DO->>A2: "What's the onboarding status of [Client Company]?"
    A2->>ID: Delegated token for App 1, on behalf of the Deal Owner
    ID-->>A2: Short-lived token (user: Deal Owner, actor: App 2 agent, audience: App 1)
    A2->>EP: A2A task: get onboarding status, client [Client Company], trace ID
    EP->>EP: Check token, role is Deal Owner, audience is App 1
    alt Simple, known question
        EP->>FP: get_onboarding_status(client_name)
        FP->>RT: Fixed read
    else Needs judgement
        EP->>A1: Goal and context
        A1->>RT: Chooses which read tools to call
    end
    RT->>DB: Query only records this Deal Owner may see
    DB-->>RT: Matching records
    RT->>RT: Strip admin-only fields
    alt One match
        RT-->>EP: Stage and missing items
        EP-->>A2: completed: "At document review. Proof of address missing."
        A2-->>DO: Shows the status
    else Two or more matches
        RT-->>EP: Candidate list
        EP-->>A2: input-required: "Which one?" with options
        A2-->>DO: "Which one?"
        DO->>A2: Picks one
        A2->>EP: Same task, with the chosen option
        EP-->>A2: completed: status for the chosen client
        A2-->>DO: Shows the status
    end
```

## The A2A task

### Request from App 2

A proposed shape, to be finalised in the A2A contract:

```json
{
  "schema_version": "1.0",
  "task_id": "task_0001",
  "trace_id": "trace_0001",
  "intent": "get_onboarding_status",
  "goal": "get onboarding status",
  "params": { "client": "[Client Company]" },
  "requested_by": { "app": "app2", "agent": "agent-app2" }
}
```

The Deal Owner's identity travels in the delegated token, never in the body. App 1 ignores any user or role sent in the payload.

### Replies from App 1

```json
{
  "task_id": "task_0001",
  "state": "completed",
  "result": {
    "stage": "document_review",
    "missing_items": ["proof_of_address"],
    "summary": "At document review. Proof of address missing."
  }
}
```

```json
{
  "task_id": "task_0001",
  "state": "input-required",
  "question": "Two clients match [Client Company]. Which one?",
  "options": [
    { "option_id": "opt_1", "label": "[Client Company], application [Application ID 1]" },
    { "option_id": "opt_2", "label": "[Client Company], application [Application ID 2]" }
  ]
}
```

### Task states

```mermaid
stateDiagram-v2
    direction TB
    [*] --> Submitted: App 2 sends the task
    Submitted --> Rejected: Token, role or audience check fails
    Submitted --> Working: Entry point accepts and routes
    Working --> Completed: One match found
    Working --> InputRequired: Two or more matches
    InputRequired --> Working: Deal Owner picks an option
    Working --> Failed: Timeout or App 1 error
    Working --> NotFound: No match among records this Deal Owner may see
    Rejected --> [*]
    Completed --> [*]
    Failed --> [*]
    NotFound --> [*]
```

## Fast path or slow path

The entry point picks the path from the task's `intent`, not by asking an LLM.

| | Fast path | Slow path |
|---|---|---|
| When | The intent is on App 1's list of known questions and its parameters are complete | The intent is unknown, open-ended, or needs interpretation |
| Example | "What's the onboarding status of [Client Company]?" | "Is anything likely to hold up [Client Company]'s onboarding this week?" |
| How | A fixed read function from [[ADR_002_Direct_Backend_Access_for_Internal_Systems]] | App 1's agent chooses which read tools to call |
| LLM calls in App 1 | None | One reasoning loop |
| Speed and cost | Low | Higher |
| Security checks | The same on both paths: token, role, record scope, redaction, audit | |

## Options considered

| Option | Description | Outcome |
|---|---|---|
| A. App 2 reads App 1's database or APIs directly | App 2's agent calls App 1's backend itself | Rejected. Puts App 1's rules and data access inside App 2, which [[ADR_001_A2A_over_MCP_Mesh]] rules out. |
| B. Always run App 1's agent | Every task goes through the slow path | Rejected. Two LLM loops for every simple status check adds delay and cost with no benefit. |
| C. Fast path only | App 1 answers only a fixed list of questions | Rejected. Questions that need judgement would get no answer. |
| D. Entry point routes between fast and slow paths | Known questions skip the LLM, others go to App 1's agent | Chosen |
| E. App 2 resolves ambiguous names | App 1 returns every match and App 2 picks | Rejected. Record matching belongs to App 1, and App 2 would receive data on clients it didn't ask about. |

## Rules

1. App 2 never touches App 1's database or APIs. It only asks App 1's agent.
2. Only Deal Owners can send A2A tasks. Client sessions never get the A2A tool, and App 1's entry point checks the role again.
3. The Deal Owner's identity comes from a short-lived delegated token meant for App 1 only. App 1 ignores any identity in the task body.
4. App 1 searches only the records this Deal Owner may see in App 1.
5. A client the Deal Owner may not see gets the same "not found" answer as a client that doesn't exist, so the reply never reveals that a record exists.
6. Admin-only fields are removed in code before anything reaches App 1's agent or leaves App 1.
7. Both paths run the same security checks. The fast path skips the LLM and nothing else.
8. Every task is logged in both applications with the task ID, trace ID, Deal Owner, records touched, path taken and outcome.
9. In this flow App 1 only reads. Writes and drafts in another application are covered by a later ADR.

## Consequences

### What we gain

- Deal Owners get answers from other applications without switching apps.
- App 1 keeps its data, rules and record matching to itself.
- Simple questions skip the LLM, which removes most of the extra delay and cost that ADR_001 accepted.
- One entry point per application is the single place to enforce "Deal Owners only".
- The fast path reuses the backend read functions built for the MVP.

### Costs and risks

| Cost or risk | Mitigation |
|---|---|
| Needs shared services that don't exist yet: registry and delegated identity | Design both in their own ADRs before this flow is built |
| Matching clients by name is ambiguous | `input-required` with options limited to records the Deal Owner may see |
| The options list in `input-required` exposes some client data | Keep each option to the fewest identifying details needed to choose |
| A failure can span two applications | Trace ID passed across both sides, and task state logged in each |
| The fast path list can drift from what App 1's agent would answer | App 1's team owns the list and tests both paths against the same questions |
| App 1 is slow or down | Timeouts on the task, and App 2 tells the Deal Owner App 1 couldn't answer |

## Open questions

- [ ] Which intents go on App 1's fast path list first?
- [ ] Should App 2 send a client name, or can it send a shared client reference when both apps know one?
- [ ] What details may an `input-required` option show to tell two clients apart?
- [ ] Timeout for a cross-application read, and what the Deal Owner sees when it expires
- [ ] Do both applications share one identity provider for staff, and how is a Deal Owner's App 2 account mapped to their App 1 account?
- [ ] How long are audit records kept in each application, and who can read them?

> [!warning] PDPA review
> This flow moves client personal data, such as [Client Company], application status and missing items, from App 1 to App 2 and possibly to App 2's LLM provider. Compliance must review sharing client data between applications, any cross-border transfer to model providers, and audit retention before A2A goes live.

## Related documents

- [[ADR_001_A2A_over_MCP_Mesh]]
- [[ADR_002_Direct_Backend_Access_for_Internal_Systems]]
- [[ADR_003_In_App_Form_Filling_with_Suggestion_Sets]]
- [[Onboarding_Assistant_Design_Decisions]]
- [[Project_One_Pager]]

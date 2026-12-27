---
title: Ascentium AI - Project One-Pager
aliases:
  - Ascentium AI One-Pager
  - AI Onboarding Assistant One-Pager
tags:
  - ascentium-ai
  - one-pager
  - onboarding
  - status/draft
doc_type: One-Pager
project: Ascentium AI
status: Draft
version: "0.1"
owner: "[Bharath Kumar MS]"
reviewers:
  - "[Sulav]"
  - "[Mahesh]"
  - "[Naveen]"
created: 2026-12-18
related:
  - "[[ADR_001_A2A_over_MCP_Mesh]]"
  - "[[ADR_002_Direct_Backend_Access_for_Internal_Systems]]"
  - "[[PRD_Ascentium_AI_Onboarding_Assistant]]"
---

# Ascentium AI - Project One-Pager

| Field             | Value                                                        |
| ----------------- | ------------------------------------------------------------ |
| **Status**        | Draft v0.1 - for team & manager review                       |
| **Date**          | 18/12/2026                                                   |
| **Owner**         | [Bharath Kumar MS]                                           |
| **First release** | AI assistant inside the **Onboarding** application (Phase-1) |

> [!abstract] TL;DR
> Clients spend **hours** filling in Ascentium's onboarding form, and InCorp_SG staff spend time doing the same work on their behalf. We will embed an **AI assistant inside the existing Onboarding application** that reads uploaded documents, pre-fills the form, answers questions and flags what is missing - while a **human always reviews and submits**. Target: **onboarding completed ~3× faster**.
> Long term, every Ascentium platform gets its own assistant, and assistants collaborate through an **A2A (Agent-to-Agent) network** - available to internal Deal Owners only.

---

## 1. Problem

- **Clients (public users)** fill in long onboarding forms by hand, re-typing details that already exist in documents they upload (company registration, IDs, proof of address). It takes hours, is error-prone, and drives back-and-forth with staff.
- **InCorp_SG staff (Deal Owners / CorpSec)** often fill the same forms on behalf of clients, and when they need information that lives in *another* Ascentium application, they switch apps and search manually.
- Knowledge needed to complete onboarding is split between **static** sources (policies, process docs, form guidance) and **dynamic** data (current application status, missing items, workflow state).

## 2. Who it's for

| User                                       | Today                                                               | With Ascentium AI                                                                                                                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Client (public user)**                   | Fills form manually, unsure what's missing or why                   | Assistant helps people by extracting data from documents, pre-fills the form, explains requirements, shows what's missing and handling general queries. Client reviews and submits. **In-app only.** |
| **Deal Owner (InCorp_SG / CorpSec staff)** | Fills forms on behalf of clients; hops between apps for information | Same in-app help, plus (future) the ability to ask other Ascentium apps' assistants for information and prepared drafts. Reviews and submits on behalf of the client/Deal-Owner.                     |

## 3. Proposed solution

### First release (MVP) - Onboarding assistant
A chat assistant embedded in the existing Onboarding application that:

1. **Answers questions** using dynamic knowledge (policies, form guidance, process definitions).
2. **Uses live application data** - status, missing documents, workflow state - scoped to what the signed-in user is allowed to see.
3. **Handling Queries** - Extracting data from uploaded documents and **pre-fills form fields**, showing the source of each value and flagging uncertain matches.
4. **Prepares drafts only.** The form is saved as `PENDING_REVIEW`; the client (or the Deal Owner acting on their behalf) reviews and clicks **Submit**.

> [!info] Client capabilities
> The full list of client-facing capabilities will be detailed in [[PRD_Ascentium_AI_Onboarding_Assistant]].

### Long-term vision - An Ascentium assistant network

```mermaid
graph LR
    DO[Deal Owner] --> A1[Onboarding Assistant]
    C[Client] --> A1
    A1 <-->|A2A - Deal Owners only| A2[App 2 Assistant]
    A1 <-->|A2A - Deal Owners only| AN[App N Assistant]
    A1 --- R[(Agent Registry)]
    A2 --- R
    AN --- R
```

- Every Ascentium platform gets its **own assistant**, which owns that application's knowledge, rules, data and workflows.
- Assistants **delegate goals** to each other over **A2A** - e.g. a Deal Owner in App 2 asks for a client's onboarding status and a prepared draft from the Onboarding assistant.
- A shared **registry** tells assistants which application owns which capability.
- **Clients never use A2A.** Cross-app access is for Deal Owners only, within the permissions they already have in each app.

## 4. Goals & success metrics

| Goal                         | Metric                                                                | Target                               |
| ---------------------------- | --------------------------------------------------------------------- | ------------------------------------ |
| Faster onboarding            | Time for a client to complete the onboarding form                     | **~3× faster** than today's baseline |
| Less manual entry            | % of form fields pre-filled from documents and accepted without edits | Baseline + target to be set in PRD   |
| Fewer incomplete submissions | Submissions returned for missing/incorrect information                | Reduction vs. baseline (TBD)         |
| Staff productivity           | Time Deal Owners spend filling forms on behalf of clients             | Reduction vs. baseline (TBD)         |

## 5. Scope

| In scope - MVP                                      | Out of scope - later phases                                      |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| In-app assistant for the **Onboarding** application | A2A connections to other Ascentium apps                          |
| Static/Dynamic knowledge + live onboarding data     | Agent registry and cross-app identity / token exchange           |
| 8 capabilities of Assistant for onboarding          | Assistants for other Ascentium platforms                         |
| Draft → review → human submit flow                  | Multiple Ascentium Projects                                      |
| Client and Deal Owner (on-behalf-of) use            | MCP server for shared tools (only if multiple consumers need it) |

The MVP is built so that A2A can be added later without rework - the assistant's capabilities are defined as clean, goal-level operations from day one. 

# 6. Assistant Capabilities for  - Onboarding

1. **UI Controlling** - Agent can control over the UI components so the user can have a detailed view on what the assistant is filling in and review it on live stage.
2. **Extraction and handling of documents** - Agent can Extract and handle multiple document types to extract info and use it as a state of memory to pre-fill the form. 
3. **Image and document Generation** - Agent can generate documents and images for the user requirements if asked for. ie, generating family tree document from the template provide on the form. 
4. **Handling general Queries** - Agent can handle all sort of general queries from the user and answers are all personalized. ie, Asking queries related to the form fields in onboarding.
5. **Conversation support** - Agent/assistant can provide general conversation support on filling out the onboarding form. 
6. **Auto-search operation** - Agent can access internet to search for queries related to onboarding form to answer if it requires. ie, eg. searching internet to answer for SSIC number for client OBO. 
7. **A2A Connector** - Agent can connect to multiple other Agents in other applications using A2A Connector effortlessly. 


## 7. Guiding principles (non-negotiable)

1. **Application ownership** — each assistant is the authority for its own application. Other assistants send *goals*, never drive its internal tools.
2. **User-triggered only** — assistants never start work on their own.
3. **Human submits** — assistants prepare drafts; final submission is always an explicit human action. The submit endpoint is never exposed to the AI.
4. **Security outside the model** — role checks (no A2A for clients), record scoping and field redaction are enforced in backend code, never by prompts.
5. **Keep internals private** — connected systems (e.g. tracking portal) are accessed through fixed, read-only, least-privilege backend functions.

## 8. Architecture direction

- **Between applications:** A2A agent network - see [[ADR_001_A2A_over_MCP_Mesh]].
  *Why:* cross-app work is delegating multi-step, stateful tasks that need human review - not simple reads - and each app must keep its own business logic.
- **Inside an application:** direct backend functions, existing APIs and read-only views - no MCP wrapper for private tools - see [[ADR_002_Direct_Backend_Access_for_Internal_Systems]].


**Related documents:** [[ADR_001_A2A_over_MCP_Mesh]] · [[ADR_002_Direct_Backend_Access_for_Internal_Systems]] · [[PRD_Ascentium_AI_Onboarding_Assistant]]

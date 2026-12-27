---
title: "ADR-001: Use A2A instead of an MCP mesh for cross-application communication"
aliases:
  - ADR-001
  - A2A over MCP Mesh
tags:
  - ascentium-ai
  - adr
  - architecture
  - a2a
  - mcp
doc_type: ADR
adr_number: 1
project: Ascentium AI
status: Accepted
version: "0.1"
owner: Bharath Kumar MS
deciders:
  - Mahesh
  - Sulav
reviewers:
  - Sulav
  - Mahesh
  - Naveen
created: 2026-12-18
related:
  - "[[Project_One_Pager]]"
  - "[[ADR_002_Direct_Backend_Access_for_Internal_Systems]]"
  - "[[PRD_Ascentium_AI_Onboarding_Assistant]]"
---

# ADR-001: Use A2A instead of an MCP mesh for cross-application communication

| Field          | Value                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------- |
| Status         | Accepted                                                                                                       |
| Date           | 18/12/2026                                                                                                     |
| Owner          | Bharath Kumar MS                                                                                               |
| Reviewers      | Sulav, Mahesh, Naveen                                                                                          |
| Applies to     | Communication between assistants of different Ascentium applications                                           |
| Does not cover | How an assistant reaches its own internal systems (see [[ADR_002_Direct_Backend_Access_for_Internal_Systems]]) |

> [!abstract] Decision
> Assistants in different Ascentium applications will talk to each other through A2A (Agent-to-Agent). A calling assistant sends a goal, and the assistant that owns the target application decides how to carry it out. We will not build a mesh where every application's LLM calls every other application's MCP tools.

## Context


Ascentium Ai is an AI powered assistance ecosystem that transforms exisiting applications into intelligent, action-oriented platforms, enabling users to interact through natural language, automate workflows, extract information from documents and complete tasks with human approval.

The MVP covers the Onboarding assistant alone, so no cross-application traffic exists yet. We are making this decision now so that the MVP's capabilities are shaped in a way that A2A can expose later without rework.

### Requirements that drive the decision

1. Each assistant is the authority on its own application. It owns the business rules, data access, workflows and connected systems behind it.
2. Cross-application work is often multi-step and stateful. It can stop because a document is missing, because an external match needs confirmation, or because a human must review a draft.
3. Deal Owners need actions in other applications, such as preparing a draft for review. Read-only lookups are only part of the traffic.
4. Clients must never reach another application through the assistant. Deal Owners may reach whatever they already have permission to see in each application.
5. Every request starts with a user, and only a human submits. Assistants never start unrelated work on their own.
6. Applications must be able to change their internals without breaking the other applications.
7. The design has to scale from one application to many Ascentium platforms.

## Options considered

### Option A: MCP mesh

Each application runs an MCP host with an LLM loop, exposes an MCP server, and keeps MCP clients connected to its peers' servers. The calling assistant discovers the remote tools and decides which ones to call and in what order.

```mermaid
graph TD
    subgraph App1[Application 1]
        H1[MCP host + LLM] --> C1[MCP clients]
        S1[MCP server]
    end
    subgraph App2[Application 2]
        H2[MCP host + LLM] --> C2[MCP clients]
        S2[MCP server]
    end
    subgraph AppN[Application N]
        HN[MCP host + LLM] --> CN[MCP clients]
        SN[MCP server]
    end
    C1 --> S2
    C1 --> SN
    C2 --> S1
    C2 --> SN
    CN --> S1
    CN --> S2
```

### Option B: A2A agent network

Each application exposes its assistant through an A2A endpoint. A calling assistant finds the target through a shared registry, then sends it a goal as a typed task. The receiving assistant plans and executes the work with its own tools and returns a result or a task state.

```mermaid
graph TD
    U[Deal Owner in App 2] --> A2[Assistant 2]
    A2 -->|A2A task: goal| A1[Assistant 1]
    A1 --> B1[App 1 backend, data, rules, connected systems]
    A1 -->|result or input required| A2
    A1 --- R[(Agent registry)]
    A2 --- R
```

### Option C: MCP with one coarse tool per application

Each application exposes a single MCP tool such as `ask_application_agent(goal)` and keeps its internal tools private. This keeps planning inside the owning application. In practice it rebuilds the A2A delegation model on top of MCP: task states, input-required handling, cancellation and capability discovery would all become conventions we define ourselves.

## Decision

We chose Option B. Cross-application requests go over A2A to the assistant that owns the target application. Option A is rejected for this use case. Option C stays a fallback if a future consumer can only speak MCP.

## Why A2A fits

### The owner of the application plans the work

Take a Deal Owner in App 2 who asks: "What is the onboarding status of [Client Company], and prepare a director change draft if it is verified."

In an MCP mesh, App 2's LLM would call Onboarding tools such as `get_application`, `list_documents`, `check_verification` and `lookup_registry`. To use them correctly, App 2 has to know what "verified" means in Onboarding, which missing document blocks progress, and when a registry match needs a person to confirm it. Onboarding's business rules end up inside App 2.

With A2A, App 2 sends the goal. The Onboarding assistant applies its own rules and replies with one of three outcomes:

- `completed`, with the status and a draft saved as `PENDING_REVIEW` plus a link to review it
- `input-required`, for example when proof of address is missing or two registry matches need a person to pick one
- `failed`, for example when access is denied

App 2 learns nothing about how Onboarding works inside.

### Applications change independently

In a mesh, peer LLMs consume each application's tool names, parameters and descriptions directly. Renaming or splitting a tool can change how another application's assistant behaves. With A2A, an application can change its database views, extractors, internal tools and workflow steps while keeping its agent-level contract (Agent Card and task schema) stable. That contract still needs versioning, so contract management remains, at a smaller surface.

### Work that pauses is modeled directly

Onboarding is full of missing documents, uncertain matches and steps that wait for a human. A2A tasks move through submitted, working, input-required, completed and failed states. MCP has optional task features and can return structured status, but using it as the only cross-application protocol would leave us to define most of the delegation conventions.

### There is one entry point to secure

A mesh exposes many tools per application, and each one needs its own authorization, record scoping and field filtering. One missed check leaks data. With A2A, each application has one ingress where it checks the delegated token, confirms the caller is a Deal Owner, and scopes the request before any domain logic runs. This simplifies enforcement of the rule that clients never use cross-application access. Every backend operation behind the ingress still needs its own authorization.

### It scales without wiring every app to every other app

A full mesh of N applications has N × (N − 1) directed peer relationships, each with configuration, credentials and compatibility to manage. Lazy connections reduce the runtime cost but leave the management cost. Remote tool schemas also add to every caller's context. A2A with a registry lets an assistant discover a peer when it needs one.

## Comparison

| Concern | A2A between assistants | MCP mesh between applications |
|---|---|---|
| Unit of work | A goal delegated to the application that owns it | A remote tool or resource call |
| Who plans the domain workflow | The assistant of the target application | Usually the calling assistant |
| Visibility of internals | Target keeps data sources and workflow private | Coarse tools can hide internals, but callers still consume tool contracts |
| Paused or multi-step work | Task states, including input-required | Possible with structured results and optional task support, with more conventions to define |
| Security surface | One ingress per application | Every exposed tool |
| Latency and model cost | Can be higher when both assistants reason | Often lower for direct tool calls |
| Debugging | Needs traces correlated across assistants | Often one orchestrator trace |
| Fit for Ascentium | Strong, given independent application owners and delegated tasks | Strong for passive tools shared by many consumers |

## Where MCP would have been better

An MCP mesh would win if most cross-application traffic were simple reads, such as a status, verified company details or a list of missing items, and users always finished the work inside the owning application. Direct tool calls are faster and cheaper, their arguments and results can be validated against a schema, and a single trace is easier to debug. MCP is also the right choice when many independent clients need the same set of passive tools.

The requirement that changed the decision was that Deal Owners need assistants to do work in other applications and return drafts for review. That is delegation of stateful work, which A2A models natively.

## Consequences

### What we gain

- Each application keeps its prompts, models, business rules, data access and connected systems behind its own assistant.
- Other applications depend on a small, stable capability contract.
- Paused and human-reviewed work has a standard representation.
- Role and permission checks for cross-application requests happen at one ingress per application.
- New Ascentium platforms join by registering an assistant, with no changes to existing ones.

### Rules that follow from this decision

- Clients' sessions never get the A2A tool. The receiving application checks the caller's role again before doing anything.
- A delegated request can produce a draft. Only a human submits it, inside the owning application, and the submit endpoint is never exposed to an assistant.
- MVP capabilities in the Onboarding assistant should be defined as goal-level operations so they can be exposed over A2A later.

## When to revisit

Reopen this decision if any of these become true:

- Most cross-application traffic turns out to be simple reads that the fast path cannot cover cheaply. 
- Several independent clients need the same passive tools, which makes an MCP server worth adding alongside A2A.
- A partner or platform we must integrate with only supports MCP.
- A2A tooling or standards change in a way that removes the advantages listed above.


## Related documents

- [[Project_One_Pager]]
- [[ADR_002_Direct_Backend_Access_for_Internal_Systems]]
- [[PRD_Ascentium_AI_Onboarding_Assistant]]

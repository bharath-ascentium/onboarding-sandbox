---
title: "ADR-003: Agent-to-backend communication over HTTPS through a Tool Gateway"
aliases:
  - ADR-003
  - Tool Gateway
  - Agent Backend Communication
tags:
  - ascentium-ai
  - adr
  - architecture
  - backend
  - security
  - tool-gateway
  - status/proposed
doc_type: ADR
adr_number: 3
project: Ascentium AI
status: Proposed
version: "0.1"
owner: Bharath Kumar MS
reviewers:
  - Sulav
  - Mahesh
  - Naveen
created: 2026-12-21
amends:
  - "[[ADR_002_Direct_Backend_Access_for_Internal_Systems]]"
related:
  - "[[Project_One_Pager]]"
  - "[[ADR_001_A2A_over_MCP_Mesh]]"
  - "[[ADR_002_Direct_Backend_Access_for_Internal_Systems]]"
  - "[[TDD_001_Frontend_Form_Bridge_and_Listener]]"
---

# ADR-003: Agent-to-backend communication over HTTPS through a Tool Gateway

| Field          | Value                                                                                                      |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| Status         | Proposed, for team review                                                                                  |
| Date           | 21/12/2026                                                                                                 |
| Owner          | Bharath Kumar MS                                                                                           |
| Reviewers      | Sulav, Mahesh, Naveen                                                                                      |
| Applies to     | How the agent service reads data from the Onboarding backend and from connected internal systems (tracking portal, CRM, document repository) |
| Does not cover | Agent-to-agent traffic ([[ADR_001_A2A_over_MCP_Mesh]]), filling the form in the browser ([[TDD_001_Frontend_Form_Bridge_and_Listener]]) |
| Amends         | [[ADR_002_Direct_Backend_Access_for_Internal_Systems]]: backend tool functions live in the AI team's Tool Gateway, not in the Onboarding backend |

> [!abstract] Decision
> The agent service reads from application backends and internal systems with **synchronous HTTPS REST calls**, made only by a deterministic **Tool Gateway** inside the agent service. The LLM chooses *which tool* to call; the gateway decides *which record*, *which credential* and *what comes back*.
>
> - **Authentication is chosen per target system:** the **user's identity via OBO** (on-behalf-of) when the target accepts it, otherwise a **read-only, least-privilege service identity** with record scoping enforced by the gateway.
> - **All calls are reads.** Writes reach the form only through the Form Bridge and autosave ([[TDD_001_Frontend_Form_Bridge_and_Listener]]) or as Suggestion Sets (A2A).
> - **Fallbacks:** when no API exists, a curated read-only database view; message queues are out of scope for interactive reads.

---

## 1. Context

The Onboarding assistant runs in a **separate agent service** (its own server, owned by the AI team). To answer questions the form itself cannot answer, it needs data from:

1. the **Onboarding backend** (application status, documents uploaded through the form, saved draft of unloaded steps), and
2. **connected internal systems** that have no agent of their own (tracking portal, CRM, document repository).

Facts that shaped this decision:

- The **Onboarding backend has no integrations** with the CRM, tracking portal or other internal tools. Routing those calls through it would require the platform team to build new integrations.
- Internal tools **do not know Onboarding's ownership rules** (which client owns which application). Some are admin-only, so clients have no account there.
- InCorp_SG has a **central platform with per-user access restrictions**, so record-level authorization exists for staff users in many systems.
- Clients likely sign in through a **separate client identity setup**, so their tokens may not be exchangeable for tokens to internal staff systems.

### Requirements

1. The model never decides which records a user may see. Scoping runs in deterministic code (ADR-002 rule 1).
2. The model never sees or supplies record IDs, user IDs or tokens.
3. Fields a user must not see are removed before results reach the model.
4. The agent never acts with administrator rights.
5. Every access is audited.
6. Latency is low: the assistant runs inside an interactive form.
7. Minimal new work for platform teams that own existing systems.

---

## 2. Options considered

### 2.1 Transport

| Option | Assessment | Verdict |
|---|---|---|
| **HTTPS REST (JSON)** | Existing backends already expose it; works with Entra ID tokens; easy to debug; supported everywhere | ✅ **Chosen** |
| gRPC | Faster and strongly typed, but existing apps do not expose it; adds work for no MVP benefit | ❌ Rejected for MVP |
| Direct database read (curated read-only view) | Works when no API exists; couples the agent to the database schema and bypasses application business logic | ⚠️ **Fallback only** (§4.3) |
| Message queue / Service Bus | Asynchronous; the user would wait for a reply that has no deadline | ❌ Not for interactive reads (§4.4) |
| MCP server per internal system | One consumer only; adds a service and a hop without benefit (already rejected in ADR-002) | ❌ Rejected |
| LLM-written SQL / generic data endpoints | Puts row scoping in the model; prompt injection can leak other clients' data | ❌ Rejected (ADR-002 Option C) |

### 2.2 Where scoping and credentials live

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| A. Route everything through the Onboarding backend (Assistant Read API proxying to internal tools) | One place for permissions; data owner enforces rules | Onboarding has **no integrations** with these tools; large new work for the platform team | ❌ Rejected for MVP |
| B. LLM runtime calls each tool directly | Fastest to build | Credentials near the model; permission rules duplicated per tool; easy to get wrong | ❌ Rejected |
| **C. Tool Gateway in the agent service** (deterministic code, no LLM) that gets ownership from Onboarding and calls each tool | No new integrations in Onboarding; credentials isolated; one place for scoping, redaction and audit | AI team owns integration code and credentials for each tool | ✅ **Chosen** |

### 2.3 Authentication to each target

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| **OBO everywhere** | Target enforces its own permissions; least privilege by default; target's audit shows the real user | Fails when the user has no account in the target (clients in admin-only tools), when the target only checks roles, or when it does not support Entra ID | ⚠️ Preferred where possible |
| **Service identity everywhere** | Works with any target, including legacy auth | Target cannot tell users apart; gateway must enforce all scoping | ⚠️ Required where OBO is impossible |
| **Per-tool choice** (OBO where supported, otherwise service identity) | Uses the strongest option each system supports | Two auth paths to build and test | ✅ **Chosen** |

---

## 3. Decision

1. **Transport:** synchronous HTTPS REST with JSON.
2. **Caller:** only the **Tool Gateway** makes backend calls. The LLM runtime can only invoke `gateway.run(tool, sessionContext)`.
3. **Authentication:** chosen per target using the checklist in §6.
4. **Scoping:** the record for every call comes from the **session context** and Onboarding's "applications this user may see", never from the model. Even with OBO, the gateway locks each call to the current application.
5. **Access methods, in order of preference:** existing or new read API → curated read-only view (§4.3) → not supported.
6. **Reads only.** No write, submit or delete operation is exposed as a backend tool.

---

## 4. How it works

### 4.1 Architecture

```mermaid
graph LR
    W[Widget] -- message + user token A --> AS
    subgraph AS[Agent service - AI team]
        L[LLM runtime] -- tool name only --> G[Tool Gateway<br/>no LLM]
    end
    G -- "my applications" OBO --> OB[Onboarding backend]
    G -- HTTPS + OBO token B --> CRM[CRM API]
    G -- HTTPS + service identity --> TP[Tracking portal API]
    G -. fallback: read-only login .-> V[(Curated read-only view)]
    G -- tokens --> E[Entra ID]
```

### 4.2 Request lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant W as Widget
    participant AS as Agent service
    participant L as LLM
    participant G as Tool Gateway
    participant E as Entra ID
    participant T as Target API

    W->>AS: POST /messages, Bearer token A (audience = agent service)
    AS->>AS: validate token A, store identity in session (never in prompt)
    AS->>L: context + tool definitions
    L-->>AS: tool_call get_crm_client_status() (no IDs)
    AS->>G: run(tool, session ctx)
    G->>G: resolve record from session + Onboarding "my applications"
    alt Target supports user identity (OBO)
        G->>E: OBO exchange: token A -> token B, scope Assistant.Read
        E-->>G: token B (same user, target audience, read scope)
    else Target does not know the user
        G->>E: managed identity -> service token (read-only)
    end
    G->>T: HTTPS GET, Bearer token, X-Trace-Id, timeout 3 s
    T->>T: validate token (issuer, audience, scope, calling app); check record access
    T-->>G: 200 data / 403
    G->>G: allow-list fields, redact, size limit, audit, label as DATA
    G-->>AS: tool_result
    AS->>L: tool_result
    L-->>W: streamed answer
```

#### OBO token exchange (gateway → Entra ID)

```text
POST https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token
  grant_type          = urn:ietf:params:oauth:grant-type:jwt-bearer
  requested_token_use = on_behalf_of
  assertion           = <token A>
  scope               = api://<target>/Assistant.Read
  client credentials  = agent service certificate or federated managed identity (no plain secrets)
```

#### Backend call

```http
GET https://<target>/api/assistant/v1/clients/{clientRef}/status
Authorization: Bearer <token B or service token>
X-Trace-Id: <trace id>
Accept: application/json
```

#### What the target validates on every request

- Signature, issuer, expiry
- **Audience** = this API
- **Scope** contains `Assistant.Read`
- **Calling application** = agent service
- **User** (OBO only) may access `clientRef`

### 4.3 Fallback: no API exists

Preferred order:

1. **Ask the owning team for a small read-only endpoint.** Best long-term option; keeps business logic with the owner.
2. **Curated read-only database view**, only if (1) is not possible in time and the data is stable:
   - a view exposing only applicant-safe columns, owned and approved by the database owner;
   - a dedicated read-only database login that can read **that view and nothing else**;
   - fixed, parameterised queries in the gateway; never model-written SQL;
   - read replica where possible, to avoid load on the primary;
   - network access restricted to the gateway.
3. **Not supported:** the assistant tells the user it cannot answer that question.

> [!warning] Trade-off of database views
> A view couples the agent to the database schema and **bypasses the application's business logic**. A status computed in application code (not stored in the database) will be wrong if read from a table. Treat the view as a versioned contract with the database owner.

### 4.4 Why message queues are not used here

Agents do not read data **from** a queue. A queue is a delivery mechanism for work that does **not** need an immediate answer. For interactive reads the user is waiting, so a synchronous HTTPS call is correct.

Possible **future** uses, outside this decision:

| Use | Why a queue fits |
|---|---|
| A2A draft preparation that takes minutes | Caller does not wait; result arrives as a Suggestion Set + link |
| Batch extraction of many documents | Long-running; progress can be reported |
| Audit events and notifications | Must not slow down or fail the user's request |

---

## 5. Rules for every backend tool

1. **Reads only.** No write, submit or delete tools.
2. **No IDs from the model.** Records come from the session and Onboarding's allowed list. Model-chosen inputs must be opaque references the backend previously returned (e.g. `document_ref`), re-checked by the gateway.
3. **Fixed requests.** The gateway builds each request; the model never writes URLs, queries or SQL.
4. **Tokens never reach the model,** prompts, tool results or logs. OBO tokens are cached per user + scope until shortly before expiry.
5. **Narrow scopes.** OBO requests only `Assistant.Read`-style scopes. Service identities are read-only and least-privilege. **The agent never acts with admin rights.**
6. **Record lock even with OBO.** An admin or Deal Owner may be able to see many records; the gateway still limits each call to the current application (mitigates the confused-deputy risk from prompt injection).
7. **Response shaping:** allow-list fields, second redaction pass, size limit, label as data (tool output is never followed as an instruction).
8. **Audit** every call: user, service identity, record, purpose, time, outcome, trace ID.
9. **Reliability:**

| Situation | Handling |
|---|---|
| Timeout (default 3 s) | Abort; return `retryable` error to the model |
| 5xx / network error | Retry once with backoff (safe because reads are idempotent) |
| 403 | No retry; return `not_allowed` without details |
| 404 | No retry; return `not_found` |
| Repeated failures | Circuit breaker: fail fast for ~30 s; form filling keeps working |
| Independent tool calls | Run in parallel |
| Stable reference data (schema, SSIC list) | Cache; never cache status |

---

## 6. Per-tool integration checklist

Fill in one row per connected system with the owning team.

| System | Accepts Entra ID tokens? | Clients / Deal Owners / admins have accounts? | Record-level access matches Onboarding? | Same IDs as Onboarding (or mapping owner)? | Read scope or read-only identity available? | Auth path |
|---|---|---|---|---|---|---|
| Onboarding backend | | | | n/a | | |
| Tracking portal | | | | | | |
| CRM | | | | | | |
| Document repository | | | | | | |

**Decision rule:** if the system accepts Entra ID tokens, the user has an account, and record-level access matches the business rule → **OBO**. Otherwise → **read-only service identity + gateway scoping**.

> [!warning] Human review required
> Entra app registrations, OBO consent, service identities, database logins and network rules involve **production credentials and access**. Each integration needs security review before it is configured. Define identity configuration as IaC (Bicep/Terraform), with secrets and certificates in Key Vault.

---

## 7. Consequences

### What we gain

- **No new integrations in the Onboarding backend.** Platform teams provide at most small read endpoints.
- **Credentials are isolated** in the gateway, away from the LLM runtime.
- **One place** for scoping, redaction, audit and reliability rules.
- **Strongest available protection per system:** where OBO works, the target enforces its own permissions.
- **Simple, debuggable transport** with standard tooling and tracing.
- **Reuse for A2A:** for simple, predefined reads, the target application's A2A entry point may call its own read function directly, without using the LLM. The request still arrives over A2A, and the same permission checks and audit apply. The calling application never accesses the target's functions directly over [[ADR_001_A2A_over_MCP_Mesh|A2A over MCP Mesh]]

### What we accept (trade-offs)

| Trade-off | Mitigation |
|---|---|
| AI team owns integration code and credentials for each internal system | Per-tool checklist; IaC; Key Vault; security review |
| Two authentication paths (OBO and service identity) to build and test | Shared gateway interface; per-tool configuration |
| With a service identity, the gateway (not the target) enforces scoping, so a gateway bug could expose data | Deterministic code, tests per tool, allow-listed fields, audit |
| Gateway depends on Onboarding's "my applications" API for ownership | Treat it as a versioned contract with the platform team |
| ID mapping may be needed when systems use different identifiers | Named mapping owner per system |
| Synchronous calls add latency to each answer | Tight timeouts, parallel calls, caching of stable data, circuit breaker |
| Clients may be unable to read admin-only systems (no account, separate identity setup) | Service identity + gateway scoping, **or** explicitly not supported for clients (open question) |
| Database-view fallback couples to schema and skips business logic | Use only when no API is possible; view owned and versioned by the database owner |

### Amendment to ADR-002

[[ADR_002_Direct_Backend_Access_for_Internal_Systems]] states that the assistant's tools are functions in the Onboarding backend. Because the agent runs in a separate service and the Onboarding backend has no integrations with internal tools, **these functions live in the AI team's Tool Gateway**. All of ADR-002's rules (fixed queries, scoping in code, least-privilege service identities, redaction, draft-only writes, audit, tool output as data) still apply unchanged.

---


## 8. When to revisit

- The Onboarding backend (or a shared integration layer) gains integrations with internal tools → reconsider routing through it (Option A).
- Several independent consumers need the same tools → consider an MCP server alongside the gateway.
- Interactive latency targets are missed → consider gRPC or caching layers for hot paths.
- A2A delegation introduces long-running work → introduce a queue for that path (§4.4).

---

## Related documents

- [[Project_One_Pager]]
- [[ADR_001_A2A_over_MCP_Mesh]]
- [[ADR_002_Direct_Backend_Access_for_Internal_Systems]]
- [[TDD_001_Frontend_Form_Bridge_and_Listener]]

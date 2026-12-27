


#### D1. The agent runs as its own service with its own storage

- **Decision:** There are two backends. The **Agent service** is new and owned by your AI team. It runs the tool-calling loop, the LLM, OCR and vision, document generation and the knowledge base, and it has its own store for chat history, extraction results and suggestions. The **Onboarding backend** already exists and is owned by the platform team.
- **Why:** AI concerns stay out of a platform that runs on several stacks owned by other teams, and your team can release on its own schedule.
- **Trade-off:** One more service to run, secure and monitor.
#### D4. Form tools run in the browser 

- **Decision:** `get_form_values`, `set_fields`, `focus_field` and similar tools are requested by the LLM but **run in the browser** by the chat widget.
- **Why:** The live form, including edits that haven't been saved yet, exists only in the browser. Reading it from the backend could mean editing out-of-date values.
- **Trade-off:** Anyone can tamper with a browser. So frontend tools are **for the UI only**: they never make permission decisions and never fetch sensitive data, and the backend still validates everything on save.

#### D5. The widget connects to the form through a "Form Bridge" contract, and ships as a separate micro-frontend 

- **Decision:** The form exposes one interface that doesn't depend on any framework: `getSchema`, `getValues`, `setValues`, `focusField`, `highlight`, `onChange`, `getReviewState`, `addItem`. The widget talks **only** to that interface and is deployed separately, as a web component or an iframe.
- **Why:**
    - It works on **form state, not the screen**, so it can fill steps the user hasn't opened.
    - Each field gets a validation result back.
    - It survives UI refactors.
    - The same widget can be reused in future Ascentium apps, each of which only has to implement the bridge.
- **Rejected:** Setting input values directly through the DOM is fragile, doesn't work with in-memory form state, and can't reach steps that aren't on screen. Hooking into the form's state library directly ties the widget to one framework.
- **Trade-off:** The platform team has to build the bridge and give every field a stable ID. That's the **biggest dependency** on them.

#### D7. AI-filled values autosave like normal values 

- **Decision:** No separate "pending" layer. AI values save immediately, are **tagged as AI-filled**, and can be **undone** per source document.
- **Why:** It's the least work for the platform team, and it's still only a draft.
- **Alternative:** Hold AI values as pending until the user accepts them. That's cleaner but means more frontend work.

#### D8. Confirm-on-submit, plus a record of what the AI filled 

- **Decision:** Submit isn't blocked. When the user clicks it, they see one list ("8 fields were filled by the assistant", with sources), then confirm and submit. The system records which values were AI-filled and that the user confirmed them.
- **Why:** It catches quiet OCR mistakes and over-trust in AI-filled data, it makes "human reviews and submits" actually true, gives a KYC audit trail, and makes the "% accepted without edits" metric measurable.
- **Trade-off:** One extra click at submit. ⚠️ Check with **CorpSec and compliance** whether this level of strictness is enough.

#### D9. The agent always acts under the user's identity — _Agreed (principle)_

- **Decision:** Even inside the one app, the agent has no identity of its own. Every backend read carries the signed-in user's identity, and the backend decides which records they can see. A2A authentication is a separate, later topic.
- **Why:** It's required by [[ADR_001_A2A_over_MCP_Mesh]] rule 1, and without it a client could see another client's data.
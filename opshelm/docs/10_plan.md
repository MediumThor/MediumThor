## MVP Milestones

### M0 — Docs-aligned scaffold
- [ ] Folder + docs exist per `99_master_build.md` binding references.
- [ ] This plan reflects the non-negotiables:
  - [ ] Lighter than a whiteboard; **not ERP**
  - [ ] Team-owned workspace data; multi-user (auth later; stub in MVP)
  - [ ] Events are append-only; job state is derived
  - [ ] AI never auto-mutates; only proposes + asks binary questions
  - [ ] Screens exist: Today, Update, Risks, Jobs, Inbox Intake

**Acceptance criteria**
- `00_context.md`, `10_plan.md`, `20_ui_spec.md` are consistent; any conflict is resolved in docs (not by “winging it” in code).

### M1 — Vite app shell + routes (scaffolding pass)
- [ ] Vite app boots locally.
- [ ] Routes/screens exist (can be placeholders):
  - [ ] Today
  - [ ] Update
  - [ ] Risks
  - [ ] Jobs
  - [ ] Inbox Intake
- [ ] Minimal nav between screens (no polish required yet).
- [ ] “Team workspace” is represented in UI/state at least as a stub (e.g., fixed team id / workspace selector stub).

**Acceptance criteria**
- A user can click through all screens without errors.
- No persistence, no backend dependencies, and no external integrations.

### M2 — Domain model + local adapter (data first, backend later)
**Stance**: **Data first, backend later.** Implement a local adapter with seed data; shape it so a future backend can replace it without rewriting screens.

- [ ] Domain types defined for: Job, Event, ProblemFlag, RiskItem, InboxSubmission, AISuggestion.
- [ ] Local adapter exposes read/write-like operations as **append-only events** (writes append; reads derive).
- [ ] Seed data is deterministic and supports realistic flows (at least a few jobs + events + risks + inbox items).

**Acceptance criteria**
- Job “current state” is computed from events (no direct mutable job record as the source of truth).
- All screens can render from the adapter without hardcoding UI-only fake objects.

### M3 — Screen flows wired to local adapter
- [ ] **Today**: derived “what matters now” view driven by event-derived job state and due-date buckets (Today / This Week / Next Week / Backlog).
- [ ] **Update**: creates new events (append-only) to represent progress/status updates; no editing history.
- [ ] **Risks**: shows risk items + problem flags and links them back to jobs/events.
- [ ] **Jobs**: browse/list + details view; details show derived state + event timeline.
- [ ] **Inbox Intake**: list + detail for submissions; supports basic triage state locally (in-memory only).

**Acceptance criteria**
- Every interaction that “changes” something produces an event (or a locally-stubbed equivalent) rather than mutating a record in place.
- The system can be refreshed/re-derived from the event list (conceptually; no real persistence required).

### M4 — AI contract (UI only; advisory)
- [ ] Define AI suggestion/question data shape in docs and code stubs (no external AI).
- [ ] Screens can display:
  - [ ] Suggestions (proposed next actions)
  - [ ] Binary questions (yes/no, A/B) that reduce ambiguity
- [ ] User must explicitly confirm before any change is applied (and “apply” means “append an event”).

**Acceptance criteria**
- No AI output directly mutates any state.
- “Apply suggestion” is always a user-driven action that results in an appended event (or a stubbed event action).

### M5 — Polish + guardrails (still lightweight)
- [ ] Keep it lighter than a whiteboard:
  - [ ] No complex workflows, no heavy forms, no deep configuration
  - [ ] Fast navigation; low-friction creation/update
- [ ] Guardrails:
  - [ ] Clear labeling that data is local/mock (until persistence exists)
  - [ ] Clear separation: UI, domain model, adapter boundaries
  - [ ] Basic empty/loading/error states (local-only)

**Acceptance criteria**
- The app remains “thin”: simple screens + clear flows + minimal ceremony.
- Adapter boundaries are explicit enough to swap to a backend later.

### M5.5 — Auth + Shop Onboarding (Firebase)
**Stance**: auth gates entry, and users operate within an **active shop** context. This enables selling OpsHelm to other businesses without turning the UI into an admin ERP.

- [ ] Firebase Authentication is wired (Google + Email/Password).
- [ ] Unauthenticated users are redirected to `/login`.
- [ ] Authenticated users with **no memberships** are redirected to `/onboarding`.
- [ ] **Pilot constraint**: a user belongs to **exactly one shop**. If they have a membership, the app auto-selects it (no shop-switching UI).

**MVP flows**
- **Sign in**: Email/Password + Google.
- **Create Shop**: create `Shop` → create `Membership` role=`Owner` → set active shop → enter app.
- **Join via Invite**: redeem invite code → create `Membership` → set active shop → enter app.
- **Invite user**: Owner/Lead creates an invite (role, usesRemaining default 1, expires default 7 days) and shares code/link.

**Acceptance criteria**
- A fresh user can sign up, create a shop, and reach `/today`.
- An existing shop member can sign in and reach `/today` (auto-selects their shop).
- An invited user can redeem an invite and becomes a member of that shop.
- Existing local adapter screens still work, scoped by active shop.

### M6 — Living SOPs + Shop Overlays + Learning Signals
- [ ] SOPs are two-layer:
  - [ ] Canonical SOPs (shared baseline) are append-only via versions (no destructive edits)
  - [ ] Shop overlays are append-only (overlay versions) and never modify canonical content
  - [ ] “Effective SOP” view is canonical + overlay combined
- [ ] Multi-shop support exists in the data model now:
  - [ ] Entities include `teamId` + `shopId` (UI can default to one demo shop)
- [ ] SOP UI exists:
  - [ ] `/sops` screen lists SOPs with search + status + area filters
  - [ ] SOP viewer drawer tabs: Effective / Canonical / Local Notes / History
  - [ ] SOP overlay editor drawer saves local changes as a new overlay version (append-only)
  - [ ] Canonical editing is behind a local “admin mode” toggle (no real auth)
- [ ] Job Detail integrates SOPs:
  - [ ] “Relevant SOPs” shows SOPs linked to job stage + active flags + key questions
  - [ ] Link/unlink SOP actions create append-only link events/records
- [ ] Learning signals (deterministic; no real AI):
  - [ ] Derived SopInsights per shop (flag frequency by stage; repeated “No” answers; etc.)
  - [ ] Deterministic “SOP Update Proposals” require confirm and create a new overlay version when applied

**Acceptance criteria**
- No real persistence, no real AI calls; everything is local/deterministic.
- SOP writes are append-only (new version/overlay revision or recorded events).

## Phase 0: Bootstrap
- [ ] Confirm binding docs are present and treated as source of truth:
  - [ ] `./opshelm/docs/10_plan.md`
  - [ ] `./opshelm/docs/20_ui_spec.md`
  - [ ] `./opshelm/docs/00_context.md`
- [ ] Choose and document UI stack and routing approach in `20_ui_spec.md` (details live there).
- [ ] Define the initial domain vocabulary in `30_data_spec.md` and service boundaries in `40_api_spec.md` (headings can be expanded as needed).

## Phase 1: UI Scaffolding
- [ ] Create the Vite shell and the 5 routes/screens.
- [ ] Add minimal navigation and layout.
- [ ] Add a “workspace/team” stub representation (hardcoded or selectable, no auth).

## Phase 2: Domain Model + Local Adapter
- [ ] Implement the domain types and append-only event model.
- [ ] Implement a local adapter with seed data.
- [ ] Implement derived job state projection(s) from events.

## Phase 3: Screen Flows
- [ ] Wire each screen to the adapter.
- [ ] Ensure updates append events, and views derive state.
- [ ] Ensure Inbox Intake is usable with seed submissions.

## Phase 4: AI Contract (UI only)
- [ ] Create mock AI suggestions/questions per a stable contract.
- [ ] Display them in UI; allow user-confirmed “apply” via appended events.

## Phase 5: Polish + Guardrails
- [ ] Tighten UX without adding ERP weight.
- [ ] Add guardrails (empty/error states, clear mock labeling, boundary clarity).

## Stop Conditions
### Out of scope for the MVP scaffolding pass (hard stop)
- [ ] Complex authorization / RBAC beyond roles: Owner / Lead / Contributor
- [ ] Real AI calls/integrations (external LLMs, prompt pipelines, tools)
- [ ] Real persistence (database, migrations, durable event store, sync)

### Also out of scope (to avoid “ERP creep”)
- [ ] Roles/permissions model beyond “team-owned workspace” concept
- [ ] Complex workflows/approvals, SLAs, inventory/procurement, time tracking, deep reporting
- [ ] Multi-tenant billing/admin, audit exports, enterprise controls


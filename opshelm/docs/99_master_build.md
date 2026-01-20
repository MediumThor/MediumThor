## OpsHelm Master Build Spec (Binding)

### Binding references (must be read first)
The following documents are **binding** for all build work. They must be read before implementing anything:
- `./opshelm/docs/10_plan.md`
- `./opshelm/docs/20_ui_spec.md`
- `./opshelm/docs/30_data_spec.md`
- `./opshelm/docs/40_api_spec.md`
- `./opshelm/docs/00_context.md`

### Conflict resolution rule (mandatory)
If any instructions, assumptions, or requirements conflict across the binding references or current prompt:
- The conflict **must be surfaced explicitly**.
- The conflict **must be resolved** by updating **`10_plan.md`** and/or **this `99_master_build.md`**.
- Conflicts must **not** be ignored or “papered over” with implementation guesses.

### Non‑negotiables
- OpsHelm is **not ERP**; it must remain lightweight (lighter than a whiteboard).
- **Team-owned workspace**: multi-user by default; data belongs to a team/workspace.
- **Append-only events**: events are immutable; job state is derived from events.
- **AI never auto-mutates state**: AI can only propose changes and ask **binary questions**; a human must apply any change.
- Core screens exist as routes: **Today, Update, Risks, Jobs, Inbox Intake**.

### Deliverables for MVP (this pass)
- A documentation-driven scaffold that supports generating:
  - the plan (`10_plan.md`)
  - the UI spec (`20_ui_spec.md`)
  - a single binding implementation contract (`99_master_build.md`)
- A **scaffolding PR** that produces an initial **Vite UI shell (routes/screens) + local mocks**:
  - Route/screen scaffolding for the core screens
  - Local in-memory adapter with seed data (data first, backend later)
  - Stubs/mocks only (no real backend, no real persistence, no real AI calls)

### Required output format (for future build prompts)
All future implementation responses must produce the following sections in order:

#### A) Plan alignment (cite headings used)
- Cite the specific headings from `00_context.md`, `10_plan.md`, and `20_ui_spec.md` used to justify the approach.

#### B) Consolidated spec
- A single, consolidated specification that merges binding references and this prompt into an implementation-ready description.

#### C) Implementation tasks (files touched + acceptance criteria)
- A task list that names the exact files to create/modify and provides acceptance criteria for each task.

#### D) Scaffolding PR (initial Vite app shell only)
#### D) Scaffolding PR (Vite UI shell + local adapter)
- Deliver the initial Vite-based UI shell with route/screen scaffolding, plus a local in-memory adapter and deterministic seed data.

### Stop condition (hard stop)
Do **not** implement any of the following in this pass:
- Real AI calls/integrations
- Real persistence for **jobs/events** (database, migrations, durable event store, sync)

### Scope update (2026-01-20): Firebase Auth + Multi-tenant onboarding (allowed)
This build is allowed to implement:
- **Firebase Authentication** (Google + Email/Password)
- Minimal multi-tenant **Shop onboarding** (Create shop, Join via invite, Invite user)

Constraints remain binding:
- Keep UI **lightweight** (not ERP).
- Preserve the **append-only event model** for jobs once a backend is wired.
- Do not break the existing **local adapter**; auth gates entry and sets active shop context, but jobs/events can remain local for now.


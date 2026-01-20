## UI Library Decision

### Default choice: Mantine UI (approved)
We will use **Mantine** as the default UI library because it provides:
- Fast, accessible primitives (inputs, lists, modals/drawers, tabs) that keep the UI **lighter than a whiteboard**.
- Solid ergonomics for responsive layout and theming without creating an “ERP dashboard” aesthetic.
- Straightforward composition for dense, high-signal screens (Today/Update/Risks).

### Tech stack (locked)
- **React + Vite + TypeScript**
- **Mantine UI**
- **React Router** (routing)
- **React Query** (server-ish state: local adapter now; backend later)
- **Zustand** (UI state: transient selections, draft forms, filters, navigation affordances)

### Design principles (OpsHelm-specific)
- **Speed over ceremony**: the **Update** flow should complete in **< 10 seconds** for common cases.
- **Append-only truth**: the UI never “edits a job” directly; it **appends an Event** and then re-derives job state.
- **AI is advisory**: AI suggestions/questions are always **review + confirm**; never auto-apply.
- **Not ERP**: avoid heavy tables, complex multi-step forms, and configuration-heavy screens.

## Information Architecture

### Routes
- `/today` — Primary hub: what matters now + quick actions
- `/update` — Fast event capture (default action path)
- `/risks` — Risk + problem flag surfacing and triage
- `/jobs` — Browse/search job list
- `/jobs/:jobId` — Job details (derived state + event timeline)
- `/inbox` — Contact form submissions triage
- `/inbox/:submissionId` — Submission detail (optional; can be drawer on list)
- `/sops` — Living SOPs (effective view = canonical + shop overlay)

### Navigation model (responsive)
- **Small screens (phone / small tablet)**: **bottom tab bar** with 5 tabs
  - Today | Update | Risks | Jobs | Inbox
- **SOP access on small screens**: keep the 5-tab primary nav; surface SOPs via a header action (e.g., “SOPs”) or a “More” drawer (to avoid nav sprawl).
- **Desktop / wide tablet**: **left rail** navigation
  - Same 5 destinations, plus secondary links (e.g., **SOPs**).

### IA constraints to keep it light
- No nested deep nav trees.
- Only one “detail view” pattern: **drawer on mobile**, **split-pane or routed detail** on desktop.
- Primary usage path is prominent: **Today → Quick Update → Risks**.

## Wireframe-Level Layout Specs

> All layouts below are text wireframes; exact styling comes later, but structure + behavior is binding.

### Screen 1: Today
**Purpose**: show what matters now, prompt the next update, surface flags/risks.

**Layout**
- Top: Header
  - Title: “Today”
  - Right side: Workspace stub (e.g., “Team: OpsHelm Demo”), optional profile stub
- Main: “Focus” sections (stacked cards, not a dense table)
  - **Due buckets**: Today / This Week / Next Week / Backlog
    - Each bucket shows a compact list of jobs (title + key status chip + flags count)
  - **Hot risks** strip (top 3–5): risk items with severity chip
  - **Inbox pulse** (if any untriaged): “X new submissions”
- Bottom (or floating action): **Quick Update** entry
  - Primary CTA: “Log update”
  - Secondary: “Flag problem”, “Add risk” (both create events)

**Key interactions**
- Tap a job → opens Job Detail (drawer on mobile; route on desktop).
- Tap “Log update” → opens Update screen with job preselected if launched from a job row.

### Screen 2: Update
**Purpose**: fastest path to append an event.

**Performance/UX target**
- Common update in **< 10 seconds**:
  - Choose job (or create new)
  - Choose update type
  - Optional note
  - Submit (append event)

**Layout**
- Header: “Update”
- Body: single-column “fast form” with minimal fields
  - Job selector (search + recent jobs)
  - Update type (radio or segmented control):
    - Progress / Blocked / Unblocked / Note / Status change (exact types defined in data spec)
  - Problem flags (multi-select enum chips; optional)
  - Risk toggle (optional): add/adjust a risk item reference (can be simple in MVP)
  - Note (short text; optional)
  - Due bucket (Today / This Week / Next Week / Backlog; optional)
- Footer: Primary button “Add update” (always visible)

**Key interactions**
- “Create new job” inline option inside job selector (creates a JobCreated event + then appends the update event).
- After submit:
  - Toast “Update logged”
  - Optional: stay on Update with job preserved for rapid consecutive updates
  - Optional: jump back to Today (configurable toggle; default: stay)

### Screen 3: Risks
**Purpose**: see and triage risks and problem flags across jobs.

**Layout**
- Header: “Risks”
- Filters row:
  - Severity (chips)
  - Status (Open / Watching / Mitigated)
  - Problem flags (multi-select)
- Main list:
  - Risk item rows: severity chip + short label + linked job + last update time
  - Inline actions: “Mark mitigated” (appends event), “Ask AI” (opens AI panel)
- Secondary panel (desktop) / drawer (mobile):
  - Risk detail: associated flags, related events, suggested next step

**Key interactions**
- Marking mitigated appends a “RiskUpdated” / “RiskMitigated” event (exact naming later).
- Problem flags are not freeform: they are multi-select enums to keep consistent language.

### Screen 4: Jobs
**Purpose**: browse/search jobs and open details.

**Layout**
- Header: “Jobs”
- Controls:
  - Search input (title + simple tokens)
  - Filters (due bucket, status, flags)
  - “New job” button (opens minimal create flow; appends JobCreated event)
- Main:
  - List (not a heavy table): each row shows
    - Title
    - Due bucket chip
    - Status chip (derived)
    - Flags summary (icons/chips)
    - Last event timestamp

**Job Detail (route `/jobs/:jobId` or split-pane)**
- Top: Job header (title + chips)
- Sections:
  - Derived state summary (status, due bucket, open risks, flags)
  - **Event timeline** (append-only): newest first; filter by type
  - Actions:
    - “Add update” (deep-link into Update with job preselected)
    - “Flag problem”
    - “Add/adjust risk”
    - “AI suggestions” panel (advisory only)

### Screen 5: Inbox (contact form submissions triage)
**Purpose**: triage inbound submissions into jobs/events.

**Layout**
- Header: “Inbox”
- Segmented control:
  - New | In review | Done
- Main list:
  - Submission rows: sender + subject + received time + status chip
  - Quick actions:
    - “Create job” (creates JobCreated event + links submission)
    - “Attach to job” (select existing job; appends event linking submission)
    - “Mark done” (local triage state in MVP; append-only event later)
- Detail drawer/pane:
  - Full message
  - Metadata (email, phone, source)
  - Actions as above

**Key interactions**
- No external webhook in MVP; submissions come from seeded local adapter data.

## Component Tree + folder structure (feature-based)

### Folder structure (feature-first)
- `src/app/`
  - `router/` (route definitions)
  - `providers/` (Mantine provider, React Query client, etc.)
  - `layout/` (Shell: nav + content)
- `src/features/today/`
  - `routes/TodayRoute`
  - `components/` (DueBucketList, FocusJobRow, HotRisksStrip, QuickUpdateCTA)
- `src/features/update/`
  - `routes/UpdateRoute`
  - `components/` (JobPicker, UpdateTypeSelector, FlagMultiSelect, DueBucketPicker, SubmitBar)
- `src/features/risks/`
  - `routes/RisksRoute`
  - `components/` (RiskFilters, RiskList, RiskRow, RiskDetailPanel)
- `src/features/jobs/`
  - `routes/JobsRoute`, `JobDetailRoute`
  - `components/` (JobList, JobRow, JobFilters, JobHeader, EventTimeline, EventRow)
- `src/features/inbox/`
  - `routes/InboxRoute`
  - `components/` (InboxList, InboxRow, InboxDetail, InboxActions)
- `src/domain/`
  - `types/` (interfaces + enums)
  - `derive/` (projection/derivation helpers)
- `src/adapters/local/`
  - `seed/` (seed data)
  - `repo/` (local repositories; append-only event append)
- `src/shared/`
  - `components/` (AppShell, EmptyState, LoadingState, ErrorState, ConfirmDialog)
  - `utils/` (time, ids, formatting)

### Component conventions
- Screens are thin: they compose feature components and call hooks.
- “Mutation” actions always call an **appendEvent** operation (even locally).
- Anything requiring explicit confirmation uses a shared `ConfirmDialog`.

## State & Data Contracts

### Data model stance (binding)
- **Source of truth**: an **append-only Event list**.
- **Derived state**: projections compute Job “current view” for Today/Jobs/Risks.
- **Data first, backend later**:
  - Use **repository interfaces** and **React Query** to consume data.
  - MVP uses a **local adapter** with seed data; backend swap should not change UI components.

### Multi-shop scope (required now)
- All domain entities that represent shop work must carry:
  - `teamId` (workspace)
  - `shopId` (shop within the workspace; UI can default to one demo shop)

### TypeScript interfaces (spec-level; used to drive implementation)

```ts
export type DueBucket = 'TODAY' | 'THIS_WEEK' | 'NEXT_WEEK' | 'BACKLOG';

export type ProblemFlag =
  | 'SCOPE_UNCLEAR_FROM_INTAKE'
  | 'MISSING_SINK'
  | 'NEED_GROMMETS'
  | 'EDGE_PROFILE_UNCONFIRMED'
  | 'SEAM_LOCATION_UNAPPROVED'
  | 'BACKSPLASH_HEIGHT_UNKNOWN'
  | 'TEMPLATE_NOT_COMPLETE'
  | 'SLAB_NOT_ALLOCATED'
  | 'APPLIANCE_SPECS_MISSING'
  | 'FAUCET_HOLE_COUNT_UNKNOWN'
  | 'INSTALL_ACCESS_UNCONFIRMED'
  | 'OTHER_NEEDS_REVIEW';

export type JobStatus = 'open' | 'in_progress' | 'blocked' | 'done';

export interface Job {
  id: string;
  teamId: string;
  shopId: string;
  title: string;
  createdAt: string; // ISO
}

export type EventType =
  | 'JOB_CREATED'
  | 'NOTE_ADDED'
  | 'STAGE_SET'
  | 'STAGE_ADVANCED'
  | 'DUE_SET'
  | 'FLAGS_UPDATED'
  | 'BLOCKED_SET'
  | 'BLOCKED_CLEARED'
  | 'CREATED_FROM_INBOX'
  | 'INBOX_LINKED_TO_JOB'
  | 'AI_SUGGESTION_RECORDED';

export interface Event {
  id: string;
  teamId: string;
  shopId: string;
  jobId: string;
  type: EventType;
  at: string; // ISO
  actor: 'human' | 'ai_stub';
  // payload is intentionally typed loosely here; refine in `30_data_spec.md`
  payload: Record<string, unknown>;
}

export interface RiskItem {
  id: string;
  teamId: string;
  shopId: string;
  jobId: string;
  level: 'LOW' | 'MED' | 'HIGH';
  status: 'open' | 'acknowledged' | 'mitigated';
  ruleId: string;
  reasons: string[];
  suggestedNextAction: string;
  createdAt: string; // ISO
}

export interface InboxSubmission {
  id: string;
  teamId: string;
  shopId: string;
  receivedAt: string; // ISO
  fromName?: string;
  fromEmail?: string;
  subject?: string;
  message: string;
  triageState: 'new' | 'in_review' | 'done' | 'ignored'; // MVP local-only state
}

export interface AISuggestion {
  id: string;
  teamId: string;
  shopId: string;
  jobId?: string;
  createdAt: string; // ISO
  kind: 'proposal' | 'binary_question';
  text: string;
  // For binary questions, we provide explicit options.
  options?: [string, string] | [string, string, string];
  requiresHumanConfirm: true;
}

// A derived view used by UI (projection result), not persisted as source of truth.
export interface JobView {
  id: string;
  teamId: string;
  shopId: string;
  title: string;
  status: JobStatus;
  stage: 'INTAKE' | 'QUOTE' | 'TEMPLATE' | 'CAD' | 'CUT' | 'CNC' | 'POLISH' | 'INSTALL' | 'DONE';
  dueBucket: DueBucket;
  problemFlags: ProblemFlag[];
  riskLevel: 'LOW' | 'MED' | 'HIGH';
  lastEventAt: string; // ISO
}
```

### SOP UI (Living SOPs)
- **Effective SOP** = canonical markdown + shop overlay markdown (overlay never edits canonical)
- SOP viewer should support tabs:
  - **Effective** (default)
  - **Canonical**
  - **Local Notes** (shop overlay)
  - **History** (versions + overlay revisions)
- SOP editor is **overlay-first**:
  - “Save local changes” creates a new overlay version (append-only)
  - Canonical editing is gated behind a local “Admin mode” toggle (no real auth)

### React Query usage (adapter-friendly)
- **Queries**
  - `jobViews(teamId)` for list-based screens (Today, Jobs)
  - `jobDetail(teamId, jobId)` returns `{ job, jobView, events, risks, aiSuggestions }`
  - `inboxList(teamId, triageState)`
- **Mutations**
  - `appendEvent(teamId, jobId, event)` is the primary write primitive.
  - Inbox triage in MVP can be local state (or modeled as events later); keep it clearly labeled as “local”.

### Caching & optimistic guidance (append-only safe)
- Optimistic updates are safe when they **append**:
  - Add the new event to the cached event list immediately.
  - Recompute the projection for `JobView` locally and update cached views.
- Never optimistically “edit” past events.
- When a real backend arrives, React Query invalidations should map cleanly to:
  - invalidate job detail
  - invalidate job views
  - invalidate risks
  - invalidate inbox lists

### Zustand (UI state only)
Use Zustand for:
- Current `teamId` selection (until auth exists)
- Draft update form state (job selection, note, flags) to keep <10s flow fast
- Local UI filters (Jobs/Risks)
- Drawer/modal open state (job detail, inbox detail, confirm dialogs)

Do not store server-ish data (jobs/events) in Zustand; that lives in React Query.

## Accessibility & Shop-Floor Usability

### Accessibility baseline
- Semantic structure: headings for sections; list semantics for job/risk lists.
- Keyboard support on desktop (tab order, escape closes dialogs/drawers).
- Form labels and helper text for every interactive control.
- Provide visible focus rings; don’t rely on color alone for status/flags.

### Shop-floor usability (gloves, glare, noise)
- Large tap targets: minimum 44×44 px for primary actions and list rows.
- High contrast mode: ensure chips/badges meet contrast requirements; avoid low-contrast gray-on-gray.
- Short forms: Update screen avoids multi-step wizards; defaults + recents reduce typing.
- Reduce cognitive load: favor chips and pre-defined enums over freeform categories.

### Offline posture (MVP)
- Assumption: machines always up (per context), but UX should degrade gracefully:
  - If adapter errors occur, show an error state with a retry action.
  - Do not build offline sync/persistence in MVP.

## Implementation Plan (Day 1–3) + pseudocode snippets

### Day 1 — Shell + navigation + route stubs
- [ ] Set up app shell layout:
  - [ ] Bottom tabs on small screens
  - [ ] Left rail on desktop
- [ ] Add route skeletons for Today/Update/Risks/Jobs/Inbox and Job detail.
- [ ] Add shared empty/loading/error states.

**Pseudocode (non-executable)**

```text
Router:
  /today -> TodayRoute
  /update -> UpdateRoute
  /risks -> RisksRoute
  /jobs -> JobsRoute
  /jobs/:jobId -> JobDetailRoute
  /inbox -> InboxRoute
  /sops -> SopsRoute
```

### Day 2 — Domain + local adapter + projections (data first)
- [ ] Define types (interfaces/enums) in `src/domain/types`.
- [ ] Create local adapter repositories with seed data:
  - [ ] list job views (projection)
  - [ ] get job detail (job + events + derived view)
  - [ ] append event
  - [ ] list risks (derived or stored, but consistent)
  - [ ] list inbox submissions
- [ ] Wire React Query to adapter.

**Pseudocode (append-only update)**

```text
User submits Update form:
  event = { type: "job_updated", at: now, payload: { note, flags, dueBucket } }
  appendEvent(teamId, jobId, event)
  locally:
    add event to cached events
    recompute JobView projection
    update Today/Jobs caches
```

### Day 3 — Screen flows + AI advisory UI
- [ ] Wire Today buckets + quick update CTA.
- [ ] Wire Update flow for <10s common case:
  - [ ] recent jobs + search
  - [ ] defaults (e.g., last used job/type)
- [ ] Wire Risks list + mitigate action (append event).
- [ ] Wire Jobs list + detail timeline.
- [ ] Wire Inbox triage + “create job / attach to job” actions (append events).
- [ ] Add AI panel:
  - [ ] show suggestions/questions
  - [ ] confirm before applying (appending event)

**Pseudocode (AI confirm)**

```text
AI suggests: "Set due bucket to This Week?"
UI shows binary question: [Yes] [No]
If user clicks Yes:
  appendEvent(type: "due_bucket_set", payload: { dueBucket: "this_week" })
If user clicks No:
  do nothing (or record dismissal locally)
```


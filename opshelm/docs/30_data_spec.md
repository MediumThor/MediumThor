## Operational Brain — Data & Rules Spec

This document defines the **operational vocabulary** for a small granite/stone fabrication shop in OpsHelm: append-only events, derived job state, required inputs by stage, real failure-mode flags, binary questions, deterministic risk rules, and Today ranking.

## 1) Domain Entities (TypeScript-level shape, but as documentation)

### Job (core fields only)
- **Intent**: team-owned work item; mutable state is **not stored here** (derived from events).

```ts
type Job = {
  id: string;
  teamId: string;
  shopId: string;
  title: string;        // short, specific
  createdAt: string;    // ISO
  createdFromInboxId?: string; // optional trace
};
```

### Event (append-only)
- **Intent**: the only write primitive; all state changes are recorded as events.

```ts
type Event = {
  id: string;
  teamId: string;
  shopId: string;
  jobId: string;
  type: EventType;
  at: string; // ISO
  actor: { kind: 'human' | 'system' | 'ai_stub'; userId?: string };
  payload: Record<string, unknown>; // validated per EventType
};
```

### InboxSubmission
- **Intent**: raw website intake that gets triaged to Quote / General / Noise.

```ts
type InboxSubmission = {
  id: string;
  teamId: string;
  shopId: string;
  receivedAt: string; // ISO
  source: 'website_contact_form';

  fromName?: string;
  fromEmail?: string;
  fromPhone?: string;
  message: string;
  subject?: string;
  address?: string; // optional, freeform

  triageState: 'new' | 'in_review' | 'done' | 'ignored';
  classification: 'quote_request' | 'general_inquiry' | 'noise' | 'unclassified';
  dedupeKey?: string;
};
```

### RiskItem
- **Intent**: derived, explainable “watch-outs” generated deterministically from job state, flags, and event recency (no real AI needed).

```ts
type RiskItem = {
  id: string;
  teamId: string;
  shopId: string;
  jobId: string;
  level: RiskLevel;
  ruleId: string;          // which deterministic rule fired
  reasons: string[];       // short strings (UI-ready)
  suggestedNextAction: string;
  createdAt: string;       // ISO
  status: 'open' | 'acknowledged' | 'mitigated';
};
```

### AISuggestion / Proposal
- **Intent**: advisory only; may propose events/questions but never auto-applies.

```ts
type AISuggestion = {
  id: string;
  teamId: string;
  shopId: string;
  jobId?: string;
  createdAt: string; // ISO
  kind: 'binary_question' | 'proposal';
  text: string;
  options?: [string, string] | [string, string, string];

  // Optional: proposal can carry a "proposed event" to apply if confirmed by a human.
  proposedEvent?: { type: EventType; payload: Record<string, unknown> };
  requiresHumanConfirm: true;
};
```

## 1.5) Identity + Multi-tenant (Firebase) entities
> OpsHelm is **team/shop-owned**. User identity comes from **Firebase Auth**; shop access is modeled via memberships.

### Role (minimal)
```ts
type Role = 'Owner' | 'Lead' | 'Contributor';
```

### UserIdentity
- **Intent**: stable record for a Firebase user (profile + timestamps). Not a permission model.

```ts
type UserIdentity = {
  uid: string;            // Firebase UID (primary key)
  email?: string;
  displayName?: string;
  photoURL?: string;
  phone?: string;         // optional (team reference)
  createdAt: string;      // ISO
  lastSeenAt: string;     // ISO
};
```

### Shop
- **Intent**: a business/workspace that owns jobs/events/SOP overlays.

```ts
type Shop = {
  id: string;             // shopId (Firestore doc id)
  // NOTE (pilot constraint): shop IDs are derived from a normalized name key so names are unique.
  // Example: "Bella Stone" -> "bella-stone"
  name: string;
  createdAt: string;      // ISO
  createdByUid: string;   // Firebase UID
};
```

### Membership
- **Intent**: user’s role within a shop (no complex RBAC).

```ts
type Membership = {
  shopId: string;
  uid: string;            // Firebase UID
  role: Role;
  createdAt: string;      // ISO
  userEmail?: string;
  userDisplayName?: string;
};
```

### Invite
- **Intent**: shareable invite code to join a shop. Redemption is validated and decrements usage.

```ts
type Invite = {
  id: string;             // inviteId (Firestore doc id; used as “code”)
  shopId: string;
  role: Role;
  usesRemaining: number;  // default 1
  expiresAt: string;      // ISO (default now+7 days)
  revoked: boolean;       // default false
  createdAt: string;      // ISO
  createdByUid: string;
};
```

### Firestore collections (MVP)
- `userIdentities/{uid}`
- `shops/{shopId}`
- `shops/{shopId}/members/{uid}`
- `invites/{inviteId}`

### Enumerations: Stage, DueBucket, RiskLevel

```ts
type Stage =
  | 'INTAKE'
  | 'QUOTE'
  | 'TEMPLATE'
  | 'CAD'
  | 'CUT'
  | 'CNC'
  | 'POLISH'
  | 'INSTALL'
  | 'DONE';

type DueBucket = 'TODAY' | 'THIS_WEEK' | 'NEXT_WEEK' | 'BACKLOG';

type RiskLevel = 'LOW' | 'MED' | 'HIGH';
```

### Living SOPs (two-layer: canonical + shop overlay)
- **Intent**: reusable SOPs across shops, with shop-specific notes/overlays that never mutate canonical content.
- **Canonical content is append-only** (new versions).
- **Overlay content is append-only** (new overlay revisions).
- **Effective SOP** = canonical markdown + overlay markdown combined at view time.

```ts
type SopStatus = 'DRAFT' | 'ACTIVE' | 'DEPRECATED';

type CanonicalSopDoc = {
  id: string;
  canonicalKey: string; // stable semantic key for reuse (e.g., "INSTALL_FINAL_CHECKS")
  title: string;
  area: 'STAGE' | 'SAFETY' | 'QUALITY' | 'TOOLS' | 'INSTALL' | 'GENERAL'; // keep simple
  status: SopStatus;
  createdAt: string; // ISO
};

// Append-only versions of canonical SOP markdown.
type SopVersion = {
  id: string;
  canonicalSopId: string;
  version: number; // monotonic per SOP
  createdAt: string; // ISO
  author: { kind: 'human' | 'system'; userId?: string };
  markdown: string;
  changeSummary: string; // short, shop-floor language
};

// Shop-specific overlay is stored as append-only revisions (overlay versions).
type ShopSopOverlay = {
  id: string;
  teamId: string;
  shopId: string;
  canonicalSopId: string;
  overlayVersion: number; // monotonic per (shop, sop)
  createdAt: string; // ISO
  author: { kind: 'human' | 'system'; userId?: string };
  markdown: string; // local notes / amendments / extra checklist
  changeSummary: string;
};

type SopLinkType = 'STAGE' | 'PROBLEM_FLAG' | 'BINARY_QUESTION' | 'EVENT_TYPE' | 'JOB';

type SopLink = {
  id: string;
  teamId: string;
  shopId: string;
  canonicalSopId: string;
  linkType: SopLinkType;
  linkKey: string; // e.g., Stage='INSTALL', ProblemFlag='MISSING_SINK', etc.
  createdAt: string; // ISO
};

type EffectiveSop = {
  teamId: string;
  shopId: string;
  canonical: CanonicalSopDoc;
  canonicalVersion: SopVersion; // latest active version
  overlay?: ShopSopOverlay;     // latest overlay revision for this shop
  effectiveMarkdown: string;    // canonical markdown + overlay (deterministic merge)
  links: SopLink[];
};
```

#### Effective SOP merge rules (deterministic)
- If no overlay exists: `effectiveMarkdown = canonicalMarkdown`.
- If overlay exists:
  - `effectiveMarkdown = canonicalMarkdown + "\n\n---\n\n## Local Notes (This Shop)\n\n" + overlayMarkdown`
  - Overlay **may add steps, warnings, and local constraints**, but must not delete canonical steps.
  - If a shop needs to “override” canonical guidance, it must do so as an **explicit local note** (e.g., “Local override: …”) rather than editing canonical text.

### Learning signals (deterministic; no real AI)

```ts
type SopInsights = {
  teamId: string;
  shopId: string;
  window: 'ALL_TIME' | 'LAST_30_DAYS';
  flagsByStage: Record<Stage, Record<string /* ProblemFlag */, number>>;
  topFlagsByStage: { stage: Stage; flag: string; count: number }[];
  repeatedNoAnswers: { questionId: string; stage: Stage; count: number }[];
};

// Learning signal source (append-only):
// - Emit an EventType `BINARY_QUESTION_ANSWERED` with payload `{ questionId, stage, answer }`.
// - `repeatedNoAnswers` counts answers where `answer === 'No'` grouped by `{stage, questionId}`.

type SopUpdateProposal = {
  id: string;
  teamId: string;
  shopId: string;
  canonicalSopId: string;
  createdAt: string; // ISO
  text: string; // shop-floor language
  rationale: string; // short
  proposedOverlayPatch: { appendMarkdown: string; changeSummary: string };
  requiresHumanConfirm: true;
};
```

## 2) Stage-by-Stage Required Inputs

### How to read this section
- **RequiredInputs**: keys the system tries to confirm. Missing inputs become **questions + flags**.
- **Cannot Advance Unless**: “soft gates”:
  - You can advance if inputs are confirmed **OR** you explicitly acknowledge missing inputs by setting the corresponding flags/questions and logging a note event.
  - This avoids “perfect-data required” while still keeping work safe and predictable.
- If something is shop-specific, it’s marked as **Assumption**.

### INTAKE (Untriaged)
- **RequiredInputs[]**
  - `customer_contact`: Customer name + best contact method (confirm: message contains name/email/phone or staff logs it)
  - `job_location`: Site address or “pickup at shop” (confirm: customer message or staff note)
  - `scope_summary`: 1–2 line scope summary (confirm: staff note)
  - `photos_or_context`: Photos or context notes (confirm: attachment or staff note) *(Assumption)*
  - `category_hint`: Countertops / vanity / backsplash / repair / other (confirm: controlled-choice) *(Assumption)*
- **OutputArtifacts[]**
  - Intake summary note
  - Initial classification (Quote/General/Noise) if from inbox
- **Cannot Advance Unless**
  - `scope_summary` exists **OR** set `SCOPE_UNCLEAR_FROM_INTAKE` + add a follow-up note
- **Typical Failure Modes**
  - Missing scope (wrong job created)
  - Missing contact info (cannot follow up)
  - Wrong classification (quote treated as noise)

### QUOTE
- **RequiredInputs[]**
  - `material_choice_known`: Slab/material selection known (confirm: customer picks OR set “TBD”) *(Assumption)*
  - `measurements_available`: Measurements available (confirm: dimensions captured) *(Assumption)*
  - `template_required`: Is template required? (confirm: Yes/No)
  - `edge_profile_confirmed`: Edge profile confirmed (confirm: customer approves option)
  - `sink_spec_known`: Sink model/spec known (confirm: model number or “customer supplied”) *(Assumption)*
  - `faucet_holes_known`: Faucet hole count/locations known (confirm: 0/1/2/3)
  - `backsplash_height_known`: Backsplash height known (confirm: number or “none”)
  - `seam_preference_known`: Seam preference known (confirm: yes/no/doesn’t care) *(Assumption)*
- **OutputArtifacts[]**
  - Quote summary (price not required in OpsHelm)
  - “Template scheduled” decision if needed
- **Cannot Advance Unless**
  - `template_required` is decided **AND**
  - at least one of:
    - `measurements_available` OR template scheduled (log note)
    - otherwise set `SCOPE_UNCLEAR_FROM_INTAKE` + `MISSING_MEASUREMENTS` *(Assumption flag)* and log next-step note
- **Typical Failure Modes**
  - Scope unclear → wrong cutouts, wrong edges
  - Appliance/sink specs missing → rework later
  - Backsplash height unknown → install surprises

### TEMPLATE
- **RequiredInputs[]**
  - `site_ready`: Cabinets installed/level, supports ready (confirm: installer/staff yes/no) *(Assumption)*
  - `sink_on_site`: Sink physically on site (confirm: yes/no)
  - `appliance_specs_on_site`: Cooktop/range specs available if relevant (confirm: yes/no)
  - `template_captured`: Template captured (confirm: template file/photo logged)
  - `seam_locations_marked`: Seams marked/considered during template (confirm: yes/no)
- **OutputArtifacts[]**
  - Template artifact (file/photo reference)
  - Confirmed cutout positions (sink/cooktop)
- **Cannot Advance Unless**
  - `template_captured` is true **OR** set `TEMPLATE_NOT_COMPLETE` + schedule template redo
- **Typical Failure Modes**
  - Template incomplete → CAD wrong
  - Sink not on site → wrong cutout
  - Site not ready → wasted trip

### CAD
- **RequiredInputs[]**
  - `template_artifact_present`: Template artifact available (confirm: attached/linked) *(Assumption)*
  - `edge_profile_confirmed`: Confirmed edge profile (confirm: customer approval)
  - `cutouts_confirmed`: Sink/cooktop/cutouts confirmed (confirm: yes/no)
  - `seam_location_approved`: Seam location approved (confirm: customer/lead yes/no)
  - `backsplash_height_known`: Backsplash height confirmed (confirm: value)
  - `overhangs_confirmed`: Overhang/support requirements confirmed (confirm: yes/no) *(Assumption)*
- **OutputArtifacts[]**
  - CAD drawing / cut plan artifact
- **Cannot Advance Unless**
  - `seam_location_approved` and `edge_profile_confirmed` **OR**
  - set `EDGE_PROFILE_UNCONFIRMED` / `SEAM_LOCATION_UNAPPROVED` and log an explicit “proceed at risk” note *(Owner/Lead only — Assumption)*
- **Typical Failure Modes**
  - Seam not approved → customer rejects at install
  - Edge profile unconfirmed → wrong finish
  - Appliance specs missing → cutout mismatch

### CUT
- **RequiredInputs[]**
  - `slab_allocated`: Specific slab allocated/reserved (confirm: slab id/label recorded)
  - `slab_inspected`: Slab inspected for defects (confirm: yes/no) *(Assumption)*
  - `layout_confirmed`: Layout confirmed (confirm: lead yes/no)
  - `seam_plan_confirmed`: Seam plan reflected in layout (confirm: yes/no)
  - `delivery_or_pickup_window_known`: When install needs material ready (confirm: due bucket/date)
- **OutputArtifacts[]**
  - Cut pieces ready for CNC/polish
- **Cannot Advance Unless**
  - `slab_allocated` **OR** set `SLAB_NOT_ALLOCATED` and log a procurement/hold note
- **Typical Failure Modes**
  - Slab not allocated → schedule slip
  - Bad slab/defects discovered late → recut

### CNC
- **RequiredInputs[]**
  - `cnc_program_ready`: CNC program/toolpaths ready (confirm: yes/no) *(Assumption)*
  - `tooling_ready`: Correct bits/tooling available (confirm: yes/no) *(Assumption)*
  - `cutout_positions_confirmed`: Sink/cooktop/hole positions confirmed (confirm: yes/no)
  - `faucet_hole_count_known`: Hole count known (confirm: 0/1/2/3)
  - `grommets_available_if_needed`: Grommets/hardware available if required (confirm: yes/no) *(Assumption)*
- **OutputArtifacts[]**
  - CNC’d cutouts, drilled holes, edge prep
- **Cannot Advance Unless**
  - `cutout_positions_confirmed` **OR** set `CUTOUT_POSITION_UNCONFIRMED` and stop CNC until resolved
- **Typical Failure Modes**
  - Wrong hole count → rework
  - Tooling missing → delay

### POLISH
- **RequiredInputs[]**
  - `edge_profile_confirmed`: Edge profile confirmed (confirm: yes/no)
  - `finish_level_confirmed`: Finish requirements known (confirm: customer/lead yes/no) *(Assumption)*
  - `seams_dry_fit_checked`: Seams dry-fit checked if applicable (confirm: yes/no) *(Assumption)*
  - `repairs_identified`: Chips/repairs identified (confirm: yes/no) *(Assumption)*
- **OutputArtifacts[]**
  - Finished surfaces, edges, seams ready for install
- **Cannot Advance Unless**
  - `edge_profile_confirmed` **OR** set `EDGE_PROFILE_UNCONFIRMED`
- **Typical Failure Modes**
  - Edge mismatch → customer complaint
  - Seam not dry-fit → install surprise

### INSTALL
- **RequiredInputs[]**
  - `install_access_confirmed`: Access/schedule confirmed (confirm: yes/no)
  - `sink_present_or_spec_confirmed`: Sink on site or spec confirmed (confirm: yes/no)
  - `appliance_specs_confirmed`: Appliance specs confirmed if relevant (confirm: yes/no)
  - `seam_location_approved`: Seam location approved (confirm: yes/no)
  - `backsplash_height_known`: Backsplash height known (confirm: value)
  - `faucet_hole_count_known`: Faucet holes confirmed (confirm: yes/no)
  - `site_ready_for_install`: Cabinets/supports ready (confirm: yes/no) *(Assumption)*
- **OutputArtifacts[]**
  - Installed stone + punch list (if any)
- **Cannot Advance Unless**
  - `install_access_confirmed` is true **OR** set `INSTALL_ACCESS_UNCONFIRMED` and reschedule
- **Typical Failure Modes**
  - Access not confirmed → wasted crew time
  - Sink not present → cannot finalize cutouts/fit

### DONE
- **RequiredInputs[]**
  - `customer_signoff`: Customer signoff (confirm: yes/no) *(Assumption)*
  - `punch_list_cleared`: Punch list cleared (confirm: yes/no) *(Assumption)*
- **OutputArtifacts[]**
  - Completion note
- **Cannot Advance Unless**
  - `customer_signoff` OR explicit “done-with-open-items” note *(Assumption)*
- **Typical Failure Modes**
  - Untracked punch list → callbacks

## 3) Problem Flag Taxonomy (Real Failure Modes Only)

### Roles (minimal)
- **Owner**: final accountable decision-maker
- **Lead**: runs the work, approves constraints
- **Contributor**: executes and logs updates

### ProblemFlag enum (stable IDs; SCREAMING_SNAKE_CASE)
> Flags should be used only for **real failure modes**. If unsure, use `OTHER_NEEDS_REVIEW` and immediately clarify via a note/question.

```ts
enum ProblemFlag {
  // Cross-stage / intake quality
  SCOPE_UNCLEAR_FROM_INTAKE,
  CUSTOMER_UNRESPONSIVE,
  ADDRESS_MISSING_OR_INVALID,
  MISSING_MEASUREMENTS, // Assumption: shop needs measurements or template

  // Quote/CAD confirmation gaps
  EDGE_PROFILE_UNCONFIRMED,
  SEAM_LOCATION_UNAPPROVED,
  BACKSPLASH_HEIGHT_UNKNOWN,
  APPLIANCE_SPECS_MISSING,
  SINK_MODEL_MISSING,
  FAUCET_HOLE_COUNT_UNKNOWN,
  CUTOUT_POSITION_UNCONFIRMED,

  // Template gaps
  TEMPLATE_NOT_COMPLETE,
  SITE_NOT_READY_FOR_TEMPLATE, // Assumption

  // Material & production
  SLAB_NOT_ALLOCATED,
  SLAB_DEFECT_FOUND,           // Assumption
  TOOLING_MISSING,             // Assumption
  NEED_GROMMETS,               // e.g., faucet/soap/air-switch hardware (Assumption)

  // Install readiness
  INSTALL_ACCESS_UNCONFIRMED,
  CABINETS_NOT_READY_FOR_INSTALL, // Assumption

  // Required examples (explicit)
  MISSING_SINK,

  // Last resort
  OTHER_NEEDS_REVIEW,
}
```

### Flag catalog (grouped by stage relevance)

#### Intake / Cross-stage
- **SCOPE_UNCLEAR_FROM_INTAKE**
  - **Description**: Intake lacks a clear scope summary (what’s being built, where, and constraints).
  - **Consequence**: Wrong quote/CAD/cutouts; rework and schedule slip.
  - **Suggested owner**: Lead
- **CUSTOMER_UNRESPONSIVE** *(Assumption)*
  - **Description**: Follow-up is needed but customer isn’t responding.
  - **Consequence**: Work stalls; wrong assumptions get made.
  - **Suggested owner**: Owner
- **ADDRESS_MISSING_OR_INVALID** *(Assumption)*
  - **Description**: No reliable install address / access context.
  - **Consequence**: Scheduling failures; wasted trip.
  - **Suggested owner**: Contributor
- **MISSING_MEASUREMENTS** *(Assumption)*
  - **Description**: No measurements and no template scheduled.
  - **Consequence**: Cannot safely produce CAD/cut.
  - **Suggested owner**: Lead

#### Quote / CAD confirmation gaps
- **EDGE_PROFILE_UNCONFIRMED**
  - **Description**: Edge profile not approved.
  - **Consequence**: Wrong polish/finish; customer rejection.
  - **Suggested owner**: Lead
- **SEAM_LOCATION_UNAPPROVED**
  - **Description**: Seam location not approved.
  - **Consequence**: Install dispute; recut risk.
  - **Suggested owner**: Owner
- **BACKSPLASH_HEIGHT_UNKNOWN**
  - **Description**: Backsplash height not decided.
  - **Consequence**: Wrong material prep; install mismatch.
  - **Suggested owner**: Lead
- **APPLIANCE_SPECS_MISSING**
  - **Description**: Cooktop/range specs not provided.
  - **Consequence**: Cutout mismatch; dangerous rework.
  - **Suggested owner**: Lead
- **SINK_MODEL_MISSING / MISSING_SINK**
  - **Description**: Sink model not known OR sink not on site when required.
  - **Consequence**: Wrong cutout; install blocked.
  - **Suggested owner**: Lead
- **FAUCET_HOLE_COUNT_UNKNOWN**
  - **Description**: Hole count/locations not confirmed.
  - **Consequence**: Wrong drilling; customer dissatisfaction.
  - **Suggested owner**: Lead
- **CUTOUT_POSITION_UNCONFIRMED** *(Assumption)*
  - **Description**: Cutout locations not confirmed against template/spec.
  - **Consequence**: Catastrophic miscut.
  - **Suggested owner**: Owner

#### Template
- **TEMPLATE_NOT_COMPLETE**
  - **Description**: Template artifact is missing or incomplete.
  - **Consequence**: CAD errors; compounding downstream mistakes.
  - **Suggested owner**: Lead
- **SITE_NOT_READY_FOR_TEMPLATE** *(Assumption)*
  - **Description**: Cabinets/supports not ready.
  - **Consequence**: Wasted trip; inaccurate template.
  - **Suggested owner**: Contributor

#### Material & production
- **SLAB_NOT_ALLOCATED**
  - **Description**: No slab reserved/allocated to this job.
  - **Consequence**: Schedule slip; wrong material used.
  - **Suggested owner**: Owner
- **SLAB_DEFECT_FOUND** *(Assumption)*
  - **Description**: Slab has defects that affect layout/quality.
  - **Consequence**: Layout redo; recut.
  - **Suggested owner**: Lead
- **TOOLING_MISSING** *(Assumption)*
  - **Description**: Required tooling/bits are missing/unavailable.
  - **Consequence**: CNC/polish delayed.
  - **Suggested owner**: Contributor
- **NEED_GROMMETS**
  - **Description**: Required grommets/hardware not available.
  - **Consequence**: Install delay or bad finish around holes.
  - **Suggested owner**: Contributor

#### Install readiness
- **INSTALL_ACCESS_UNCONFIRMED**
  - **Description**: No confirmed access window/keys/parking/path.
  - **Consequence**: Wasted crew time; missed due bucket.
  - **Suggested owner**: Lead
- **CABINETS_NOT_READY_FOR_INSTALL** *(Assumption)*
  - **Description**: Cabinets/supports not ready.
  - **Consequence**: Install fails; reschedule.
  - **Suggested owner**: Lead

#### Last resort
- **OTHER_NEEDS_REVIEW**
  - **Description**: A real issue exists but taxonomy doesn’t yet cover it.
  - **Consequence**: Issue may be ignored; inconsistent language.
  - **Suggested owner**: Owner

## 4) Binary Questions Per Stage

> Questions are **shop-floor language**, binary or small controlled-choice (2–3 options). Each maps to a RequiredInput key and/or a ProblemFlag. If answered “No” (or a risky choice), a flag is set and/or the stage is blocked until clarified.

### INTAKE — System Questions (5–12)
- **id**: INTAKE_Q1  
  **text**: “Do we have a clear scope summary?”  
  **when_to_ask**: INTAKE; always for new jobs  
  **maps_to**: `scope_summary`, `SCOPE_UNCLEAR_FROM_INTAKE`  
  **if_no_then**: set `SCOPE_UNCLEAR_FROM_INTAKE`
- **id**: INTAKE_Q2  
  **text**: “Is the install address known?”  
  **when_to_ask**: INTAKE; if install implied  
  **maps_to**: `job_location`, `ADDRESS_MISSING_OR_INVALID`  
  **if_no_then**: set `ADDRESS_MISSING_OR_INVALID`
- **id**: INTAKE_Q3  
  **text**: “Is this a quote request?” (Quote / General / Noise)  
  **when_to_ask**: INTAKE; for inbox-created items  
  **maps_to**: inbox classification  
  **if_no_then**: classify as General/Noise and mark triage state
- **id**: INTAKE_Q4  
  **text**: “Do we have customer contact info?”  
  **when_to_ask**: INTAKE; always  
  **maps_to**: `customer_contact`  
  **if_no_then**: set `CUSTOMER_UNRESPONSIVE` *(Assumption)*
- **id**: INTAKE_Q5  
  **text**: “Do we have photos or enough context to quote?”  
  **when_to_ask**: INTAKE → QUOTE; if classification=quote_request  
  **maps_to**: `photos_or_context`, `SCOPE_UNCLEAR_FROM_INTAKE`  
  **if_no_then**: set `SCOPE_UNCLEAR_FROM_INTAKE`

### QUOTE — System Questions (5–12)
- **id**: QUOTE_Q1  
  **text**: “Measurements in hand?” (Yes / No / Needs template)  
  **when_to_ask**: QUOTE; always  
  **maps_to**: `measurements_available`, `template_required`, `MISSING_MEASUREMENTS`  
  **if_no_then**: set `MISSING_MEASUREMENTS` and schedule template
- **id**: QUOTE_Q2  
  **text**: “Sink selected?”  
  **when_to_ask**: QUOTE; if sink cutout likely  
  **maps_to**: `sink_spec_known`, `MISSING_SINK`  
  **if_no_then**: set `MISSING_SINK`
- **id**: QUOTE_Q3  
  **text**: “Faucet hole count known?”  
  **when_to_ask**: QUOTE; if faucet holes relevant  
  **maps_to**: `faucet_holes_known`, `FAUCET_HOLE_COUNT_UNKNOWN`  
  **if_no_then**: set `FAUCET_HOLE_COUNT_UNKNOWN`
- **id**: QUOTE_Q4  
  **text**: “Edge profile picked?”  
  **when_to_ask**: QUOTE; always  
  **maps_to**: `edge_profile_confirmed`, `EDGE_PROFILE_UNCONFIRMED`  
  **if_no_then**: set `EDGE_PROFILE_UNCONFIRMED`
- **id**: QUOTE_Q5  
  **text**: “Backsplash height decided?”  
  **when_to_ask**: QUOTE; if backsplash included  
  **maps_to**: `backsplash_height_known`, `BACKSPLASH_HEIGHT_UNKNOWN`  
  **if_no_then**: set `BACKSPLASH_HEIGHT_UNKNOWN`
- **id**: QUOTE_Q6  
  **text**: “Any appliances with cutouts?”  
  **when_to_ask**: QUOTE; always  
  **maps_to**: `appliance_specs_on_site`, `APPLIANCE_SPECS_MISSING`  
  **if_no_then**: set `APPLIANCE_SPECS_MISSING` *(Assumption if appliances present)*

### TEMPLATE — System Questions (5–12)
- **id**: TEMPLATE_Q1  
  **text**: “Site ready for template?”  
  **when_to_ask**: TEMPLATE; before dispatch  
  **maps_to**: `site_ready`, `SITE_NOT_READY_FOR_TEMPLATE`  
  **if_no_then**: set `SITE_NOT_READY_FOR_TEMPLATE`
- **id**: TEMPLATE_Q2  
  **text**: “Sink on site for template?”  
  **when_to_ask**: TEMPLATE; if sink cutout  
  **maps_to**: `sink_on_site`, `MISSING_SINK`  
  **if_no_then**: set `MISSING_SINK`
- **id**: TEMPLATE_Q3  
  **text**: “Template captured and saved?”  
  **when_to_ask**: TEMPLATE; end-of-visit  
  **maps_to**: `template_captured`, `TEMPLATE_NOT_COMPLETE`  
  **if_no_then**: set `TEMPLATE_NOT_COMPLETE`
- **id**: TEMPLATE_Q4  
  **text**: “Seams marked during template?”  
  **when_to_ask**: TEMPLATE; if seams likely  
  **maps_to**: `seam_locations_marked`, `SEAM_LOCATION_UNAPPROVED`  
  **if_no_then**: set `SEAM_LOCATION_UNAPPROVED` *(pending approval)*
- **id**: TEMPLATE_Q5  
  **text**: “Any appliance specs confirmed on site?”  
  **when_to_ask**: TEMPLATE; if appliances present  
  **maps_to**: `appliance_specs_on_site`, `APPLIANCE_SPECS_MISSING`  
  **if_no_then**: set `APPLIANCE_SPECS_MISSING`

### CAD — System Questions (5–12)
- **id**: CAD_Q1  
  **text**: “Template artifact loaded into CAD?”  
  **when_to_ask**: CAD; always  
  **maps_to**: `template_artifact_present`, `TEMPLATE_NOT_COMPLETE`  
  **if_no_then**: set `TEMPLATE_NOT_COMPLETE`
- **id**: CAD_Q2  
  **text**: “Edge profile approved?”  
  **when_to_ask**: CAD; always  
  **maps_to**: `edge_profile_confirmed`, `EDGE_PROFILE_UNCONFIRMED`  
  **if_no_then**: set `EDGE_PROFILE_UNCONFIRMED`
- **id**: CAD_Q3  
  **text**: “Seam locations approved?”  
  **when_to_ask**: CAD; if seams exist  
  **maps_to**: `seam_location_approved`, `SEAM_LOCATION_UNAPPROVED`  
  **if_no_then**: set `SEAM_LOCATION_UNAPPROVED`
- **id**: CAD_Q4  
  **text**: “All cutout positions confirmed?”  
  **when_to_ask**: CAD; always  
  **maps_to**: `cutouts_confirmed`, `CUTOUT_POSITION_UNCONFIRMED`  
  **if_no_then**: set `CUTOUT_POSITION_UNCONFIRMED`
- **id**: CAD_Q5  
  **text**: “Backsplash height confirmed?”  
  **when_to_ask**: CAD; if backsplash included  
  **maps_to**: `backsplash_height_known`, `BACKSPLASH_HEIGHT_UNKNOWN`  
  **if_no_then**: set `BACKSPLASH_HEIGHT_UNKNOWN`

### CUT — System Questions (5–12)
- **id**: CUT_Q1  
  **text**: “Slab allocated?”  
  **when_to_ask**: CUT; before cutting  
  **maps_to**: `slab_allocated`, `SLAB_NOT_ALLOCATED`  
  **if_no_then**: set `SLAB_NOT_ALLOCATED`
- **id**: CUT_Q2  
  **text**: “Slab inspected for defects?”  
  **when_to_ask**: CUT; before cutting  
  **maps_to**: `slab_inspected`, `SLAB_DEFECT_FOUND`  
  **if_no_then**: set `SLAB_DEFECT_FOUND` *(Assumption)*
- **id**: CUT_Q3  
  **text**: “Layout confirmed?”  
  **when_to_ask**: CUT; always  
  **maps_to**: `layout_confirmed`  
  **if_no_then**: set `SCOPE_UNCLEAR_FROM_INTAKE` *(fallback)*
- **id**: CUT_Q4  
  **text**: “Seam plan reflected in layout?”  
  **when_to_ask**: CUT; if seams exist  
  **maps_to**: `seam_plan_confirmed`, `SEAM_LOCATION_UNAPPROVED`  
  **if_no_then**: set `SEAM_LOCATION_UNAPPROVED`
- **id**: CUT_Q5  
  **text**: “Any cutout positions still unconfirmed?”  
  **when_to_ask**: CUT; always  
  **maps_to**: `cutouts_confirmed`, `CUTOUT_POSITION_UNCONFIRMED`  
  **if_no_then**: set `CUTOUT_POSITION_UNCONFIRMED`

### CNC — System Questions (5–12)
- **id**: CNC_Q1  
  **text**: “CNC program ready?”  
  **when_to_ask**: CNC; before start  
  **maps_to**: `cnc_program_ready`, `TOOLING_MISSING`  
  **if_no_then**: set `TOOLING_MISSING` *(Assumption)*
- **id**: CNC_Q2  
  **text**: “Tooling ready?”  
  **when_to_ask**: CNC; before start  
  **maps_to**: `tooling_ready`, `TOOLING_MISSING`  
  **if_no_then**: set `TOOLING_MISSING`
- **id**: CNC_Q3  
  **text**: “Faucet hole count confirmed?”  
  **when_to_ask**: CNC; if drilling  
  **maps_to**: `faucet_hole_count_known`, `FAUCET_HOLE_COUNT_UNKNOWN`  
  **if_no_then**: set `FAUCET_HOLE_COUNT_UNKNOWN`
- **id**: CNC_Q4  
  **text**: “Grommets/hardware on hand if needed?”  
  **when_to_ask**: CNC; if holes are being made  
  **maps_to**: `grommets_available_if_needed`, `NEED_GROMMETS`  
  **if_no_then**: set `NEED_GROMMETS`
- **id**: CNC_Q5  
  **text**: “All cutout positions confirmed?”  
  **when_to_ask**: CNC; always  
  **maps_to**: `cutout_positions_confirmed`, `CUTOUT_POSITION_UNCONFIRMED`  
  **if_no_then**: set `CUTOUT_POSITION_UNCONFIRMED`

### POLISH — System Questions (5–12)
- **id**: POLISH_Q1  
  **text**: “Edge profile confirmed?”  
  **when_to_ask**: POLISH; always  
  **maps_to**: `edge_profile_confirmed`, `EDGE_PROFILE_UNCONFIRMED`  
  **if_no_then**: set `EDGE_PROFILE_UNCONFIRMED`
- **id**: POLISH_Q2  
  **text**: “Finish level confirmed?”  
  **when_to_ask**: POLISH; always *(Assumption)*  
  **maps_to**: `finish_level_confirmed`  
  **if_no_then**: set `OTHER_NEEDS_REVIEW`
- **id**: POLISH_Q3  
  **text**: “Seams dry-fit checked?”  
  **when_to_ask**: POLISH; if seams exist  
  **maps_to**: `seams_dry_fit_checked`, `SEAM_LOCATION_UNAPPROVED`  
  **if_no_then**: set `SEAM_LOCATION_UNAPPROVED` *(needs review)*
- **id**: POLISH_Q4  
  **text**: “Any chips/repairs found?”  
  **when_to_ask**: POLISH; always *(Assumption)*  
  **maps_to**: `repairs_identified`  
  **if_no_then**: none
- **id**: POLISH_Q5  
  **text**: “Backsplash height confirmed?”  
  **when_to_ask**: POLISH; if backsplash pieces included  
  **maps_to**: `backsplash_height_known`, `BACKSPLASH_HEIGHT_UNKNOWN`  
  **if_no_then**: set `BACKSPLASH_HEIGHT_UNKNOWN`

### INSTALL — System Questions (5–12)
- **id**: INSTALL_Q1  
  **text**: “Access confirmed for install?”  
  **when_to_ask**: INSTALL; always  
  **maps_to**: `install_access_confirmed`, `INSTALL_ACCESS_UNCONFIRMED`  
  **if_no_then**: set `INSTALL_ACCESS_UNCONFIRMED`
- **id**: INSTALL_Q2  
  **text**: “Cabinets/support ready?”  
  **when_to_ask**: INSTALL; always *(Assumption)*  
  **maps_to**: `site_ready_for_install`, `CABINETS_NOT_READY_FOR_INSTALL`  
  **if_no_then**: set `CABINETS_NOT_READY_FOR_INSTALL`
- **id**: INSTALL_Q3  
  **text**: “Sink present or specs confirmed?”  
  **when_to_ask**: INSTALL; if sink cutout  
  **maps_to**: `sink_present_or_spec_confirmed`, `MISSING_SINK`  
  **if_no_then**: set `MISSING_SINK`
- **id**: INSTALL_Q4  
  **text**: “Faucet hole count confirmed?”  
  **when_to_ask**: INSTALL; if faucet holes  
  **maps_to**: `faucet_hole_count_known`, `FAUCET_HOLE_COUNT_UNKNOWN`  
  **if_no_then**: set `FAUCET_HOLE_COUNT_UNKNOWN`
- **id**: INSTALL_Q5  
  **text**: “Seam location approved?”  
  **when_to_ask**: INSTALL; if seams exist  
  **maps_to**: `seam_location_approved`, `SEAM_LOCATION_UNAPPROVED`  
  **if_no_then**: set `SEAM_LOCATION_UNAPPROVED`
- **id**: INSTALL_Q6  
  **text**: “Backsplash height confirmed?”  
  **when_to_ask**: INSTALL; if backsplash included  
  **maps_to**: `backsplash_height_known`, `BACKSPLASH_HEIGHT_UNKNOWN`  
  **if_no_then**: set `BACKSPLASH_HEIGHT_UNKNOWN`

### DONE — System Questions (5–12)
- **id**: DONE_Q1  
  **text**: “Customer signoff captured?”  
  **when_to_ask**: DONE; when attempting to mark done *(Assumption)*  
  **maps_to**: `customer_signoff`  
  **if_no_then**: set `OTHER_NEEDS_REVIEW`
- **id**: DONE_Q2  
  **text**: “Punch list cleared?”  
  **when_to_ask**: DONE; when attempting to mark done *(Assumption)*  
  **maps_to**: `punch_list_cleared`  
  **if_no_then**: set `OTHER_NEEDS_REVIEW`

## 5) Derived Risk Rules (Deterministic)

### Risk scoring model (simple + explainable)
- Compute a **RiskScore** from:
  - **Due proximity**
    - DueBucket TODAY: +4
    - THIS_WEEK: +3
    - NEXT_WEEK: +2
    - BACKLOG/unknown: +1
    - Explicit due date within 48h: +5 *(Assumption: if due dates are used)*
  - **Stage urgency weight** (later stages have higher impact):
    - INSTALL +4, POLISH +3, CNC +3, CUT +3, CAD +2, TEMPLATE +2, QUOTE +1, INTAKE +1, DONE +0
  - **Blocked**: +3
  - **Flags**: +1 to +5 depending on severity (see rules below)
  - **Event recency**:
    - No update in 48h while due is TODAY/THIS_WEEK: +2

Map score to level:
- 0–4 → LOW
- 5–8 → MED
- 9+ → HIGH

### Prioritized deterministic rules (10–20)
Each rule produces:
- **RiskLevel**
- **Reason strings**
- **Suggested next action**

1) **RISK_01_TEMPLATE_TODAY_BLOCKER**
   - If DueBucket=TODAY AND Stage in {QUOTE, TEMPLATE, CAD} AND `TEMPLATE_NOT_COMPLETE` → **HIGH**
   - Reasons: “Due today but template incomplete”
   - Next action: “Confirm template schedule or reset due bucket”

2) **RISK_02_INSTALL_MISSING_SINK**
   - If Stage=INSTALL AND (`MISSING_SINK` OR `SINK_MODEL_MISSING`) → **HIGH**
   - Reasons: “Install stage but sink not confirmed”
   - Next action: “Get sink model or ensure sink on site”

3) **RISK_03_INSTALL_HOLES_UNKNOWN**
   - If Stage=INSTALL AND `FAUCET_HOLE_COUNT_UNKNOWN` → **HIGH**
   - Reasons: “Install risk: faucet hole count unknown”
   - Next action: “Confirm hole count/location now”

4) **RISK_04_CAD_SEAMS_UNAPPROVED**
   - If Stage in {CAD, CUT, CNC, POLISH, INSTALL} AND `SEAM_LOCATION_UNAPPROVED` → **HIGH**
   - Reasons: “Seam location not approved”
   - Next action: “Get seam approval before proceeding”

5) **RISK_05_EDGE_UNCONFIRMED_LATE**
   - If Stage in {POLISH, INSTALL} AND `EDGE_PROFILE_UNCONFIRMED` → **HIGH**
   - Reasons: “Edge profile unconfirmed late in process”
   - Next action: “Confirm edge profile immediately”

6) **RISK_06_SLAB_NOT_ALLOCATED_CUT**
   - If Stage in {CUT, CNC} AND `SLAB_NOT_ALLOCATED` → **HIGH**
   - Reasons: “No slab allocated for production stage”
   - Next action: “Allocate slab or pause schedule”

7) **RISK_07_APPLIANCE_SPECS_MISSING_AFTER_TEMPLATE**
   - If Stage in {CAD, CUT, CNC} AND `APPLIANCE_SPECS_MISSING` → **MED/HIGH**
   - Reasons: “Appliance specs missing but production underway”
   - Next action: “Request appliance specs; confirm cutout dimensions”

8) **RISK_08_SCOPE_UNCLEAR_STALLED**
   - If Stage=QUOTE AND `SCOPE_UNCLEAR_FROM_INTAKE` AND no follow-up event in 48h → **MED/HIGH**
   - Reasons: “Scope unclear and no follow-up in 48h”
   - Next action: “Send 2–3 binary questions to customer; log note”

9) **RISK_09_INSTALL_ACCESS_UNCONFIRMED**
   - If Stage=INSTALL AND `INSTALL_ACCESS_UNCONFIRMED` → **HIGH**
   - Reasons: “Install access not confirmed”
   - Next action: “Confirm access window/keys/parking”

10) **RISK_10_BACKSPLASH_UNKNOWN_LATE**
   - If Stage in {CAD, CUT, CNC, POLISH, INSTALL} AND `BACKSPLASH_HEIGHT_UNKNOWN` → **MED/HIGH**
   - Reasons: “Backsplash height unknown late”
   - Next action: “Confirm backsplash height or remove backsplash scope”

11) **RISK_11_CUTOUT_UNCONFIRMED**
   - If Stage in {CUT, CNC} AND `CUTOUT_POSITION_UNCONFIRMED` → **HIGH**
   - Reasons: “Cutout positions unconfirmed before machining”
   - Next action: “Stop and confirm cutout positions”

12) **RISK_12_NEED_GROMMETS_INSTALL**
   - If Stage in {CNC, INSTALL} AND `NEED_GROMMETS` → **MED**
   - Reasons: “Hardware/grommets not ready”
   - Next action: “Acquire grommets/hardware before final steps”

13) **RISK_13_CUSTOMER_UNRESPONSIVE_DUE_SOON**
   - If DueBucket in {TODAY, THIS_WEEK} AND `CUSTOMER_UNRESPONSIVE` → **MED/HIGH**
   - Reasons: “Customer unresponsive with due soon”
   - Next action: “Escalate: call/text and set fallback decision deadline”

14) **RISK_14_SITE_NOT_READY_FOR_INSTALL**
   - If Stage=INSTALL AND `CABINETS_NOT_READY_FOR_INSTALL` → **HIGH**
   - Reasons: “Install blocked by site readiness”
   - Next action: “Confirm cabinets/support readiness; reschedule if needed”

15) **RISK_15_STALE_UPDATES_DUE_SOON**
   - If DueBucket in {TODAY, THIS_WEEK} AND last update > 48h → **MED**
   - Reasons: “No update in 48h while due soon”
   - Next action: “Log quick update or re-bucket due”

## 6) Today Ranking Rules (Deterministic)

### Sorting keys (stable) + tie-breakers
1) **Due urgency**
   - Explicit due date (soonest first) if present
   - Else DueBucket order: TODAY → THIS_WEEK → NEXT_WEEK → BACKLOG
2) **Stage urgency** (higher first)
   - INSTALL > POLISH > CNC > CUT > CAD > TEMPLATE > QUOTE > INTAKE > DONE
3) **RiskLevel** (HIGH > MED > LOW)
4) **Blocked proximity boost**
   - If blocked and due is TODAY/THIS_WEEK, boost above non-blocked of similar stage
5) **LastUpdated recency**
   - Older updates rise *when due is soon* (forces attention)
6) **Stable tie-breaker**
   - jobId ascending (or createdAt)

### “Why ranked here” explanation template (UI text)
- “Due: {dueBucketOrDate}”
- “Stage: {stage}”
- “Risks: {riskLevel} — {topReason}”
- “Last update: {age}”



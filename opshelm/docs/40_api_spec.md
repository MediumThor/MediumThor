## Operational Brain — API / Repository Contract

This spec is **backend-agnostic**: it defines repository interfaces and event contracts that work for the **local in-memory adapter (MVP)** and later swap to REST/Firestore without changing screen logic.

## 1) Repository Interfaces

> Notes:
> - **Events are append-only**: state changes happen via `appendEvent(...)`.
> - **Job state is derived** (projection) either client-side (MVP) or server-side later.
> - Roles are minimal: **Owner / Lead / Contributor**. No complex RBAC.

### Common types (documentation-level)

```ts
type Id = string;
type ISODateTime = string;

type Stage = 'INTAKE' | 'QUOTE' | 'TEMPLATE' | 'CAD' | 'CUT' | 'CNC' | 'POLISH' | 'INSTALL' | 'DONE';
type DueBucket = 'TODAY' | 'THIS_WEEK' | 'NEXT_WEEK' | 'BACKLOG';
type RiskLevel = 'LOW' | 'MED' | 'HIGH';

type Role = 'Owner' | 'Lead' | 'Contributor';

type Job = { id: Id; teamId: Id; title: string; createdAt: ISODateTime; createdFromInboxId?: Id };
type Event = { id: Id; teamId: Id; jobId: Id; type: EventType; at: ISODateTime; actor: any; payload: Record<string, unknown> };

type JobView = {
  id: Id;
  teamId: Id;
  title: string;
  stage: Stage;
  dueBucket: DueBucket;
  dueDate?: ISODateTime; // optional explicit
  blocked: boolean;
  problemFlags: string[]; // ProblemFlag IDs
  riskLevel: RiskLevel;
  lastEventAt: ISODateTime;
};

type InboxSubmission = {
  id: Id;
  teamId: Id;
  shopId: Id;
  receivedAt: ISODateTime;
  fromName?: string;
  fromEmail?: string;
  fromPhone?: string;
  subject?: string;
  message: string;
  address?: string;
  triageState: 'new' | 'in_review' | 'done' | 'ignored';
  classification: 'quote_request' | 'general_inquiry' | 'noise' | 'unclassified';
  dedupeKey?: string;
};

type RiskItem = { id: Id; teamId: Id; jobId: Id; level: RiskLevel; ruleId: string; reasons: string[]; suggestedNextAction: string; createdAt: ISODateTime; status: 'open' | 'acknowledged' | 'mitigated' };
```

### JobRepository

```ts
interface JobRepository {
  listJobs(scope: { teamId: Id; shopId: Id }): Promise<Job[]>;
  getJob(scope: { teamId: Id; shopId: Id }, jobId: Id): Promise<Job | null>;
  createJob(scope: { teamId: Id; shopId: Id }, input: { title: string; createdFromInboxId?: Id }): Promise<Job>;
}
```

### EventRepository (append-only)

```ts
interface EventRepository {
  listEvents(scope: { teamId: Id; shopId: Id }, filter?: { jobId?: Id; limit?: number }): Promise<Event[]>;
  appendEvent(scope: { teamId: Id; shopId: Id }, jobId: Id, input: { type: EventType; payload: Record<string, unknown> }): Promise<Event>;
}
```

### Derived job state (projection)

```ts
interface JobStateProjector {
  // MVP: derived client-side from events + jobs
  listJobViews(scope: { teamId: Id; shopId: Id }): Promise<JobView[]>;
  getJobDetail(scope: { teamId: Id; shopId: Id }, jobId: Id): Promise<{
    job: Job;
    view: JobView;
    events: Event[];
    risks: RiskItem[];
  } | null>;
}
```

### InboxRepository

```ts
interface InboxRepository {
  listSubmissions(scope: { teamId: Id; shopId: Id }, filter?: { triageState?: InboxSubmission['triageState'] }): Promise<InboxSubmission[]>;
  getSubmission(scope: { teamId: Id; shopId: Id }, submissionId: Id): Promise<InboxSubmission | null>;

  classifySubmission(scope: { teamId: Id; shopId: Id }, submissionId: Id, classification: InboxSubmission['classification']): Promise<void>;
  markIgnored(scope: { teamId: Id; shopId: Id }, submissionId: Id, reason?: string): Promise<void>;
  setTriageState(scope: { teamId: Id; shopId: Id }, submissionId: Id, triageState: InboxSubmission['triageState']): Promise<void>;

  // Converts to stage=QUOTE draft job + links submission; uses events to preserve audit trail.
  convertToDraftJob(scope: { teamId: Id; shopId: Id }, submissionId: Id, input: {
    title: string;
    dueBucket?: DueBucket;
    dueDate?: ISODateTime;
  }): Promise<{ job: Job; createdEvents: Event[] }>;
}
```

### RiskRepository (optional; can be derived client-side)

```ts
interface RiskRepository {
  listRisks(scope: { teamId: Id; shopId: Id }, filter?: { jobId?: Id; status?: RiskItem['status'] }): Promise<RiskItem[]>;
}
```

### SopRepository (Living SOPs)

```ts
type SopStatus = 'DRAFT' | 'ACTIVE' | 'DEPRECATED';
type SopLinkType = 'STAGE' | 'PROBLEM_FLAG' | 'BINARY_QUESTION' | 'EVENT_TYPE' | 'JOB';

type CanonicalSopDoc = { id: Id; canonicalKey: string; title: string; area: string; status: SopStatus; createdAt: ISODateTime };
type SopVersion = { id: Id; canonicalSopId: Id; version: number; createdAt: ISODateTime; markdown: string; changeSummary: string };
type ShopSopOverlay = { id: Id; teamId: Id; shopId: Id; canonicalSopId: Id; overlayVersion: number; createdAt: ISODateTime; markdown: string; changeSummary: string };
type SopLink = { id: Id; teamId: Id; shopId: Id; canonicalSopId: Id; linkType: SopLinkType; linkKey: string; createdAt: ISODateTime };

type EffectiveSop = {
  teamId: Id;
  shopId: Id;
  canonical: CanonicalSopDoc;
  canonicalVersion: SopVersion;
  overlay?: ShopSopOverlay;
  effectiveMarkdown: string;
  links: SopLink[];
};

interface SopRepository {
  listSops(scope: { teamId: Id; shopId: Id }, filter?: { search?: string; area?: string; status?: SopStatus }): Promise<CanonicalSopDoc[]>;
  getSop(scope: { teamId: Id; shopId: Id }, canonicalSopId: Id): Promise<{
    canonical: CanonicalSopDoc;
    versions: SopVersion[];           // newest first
    overlayHistory: ShopSopOverlay[]; // newest first
    links: SopLink[];
    effective: EffectiveSop;
  }>;

  createCanonicalSop(scope: { teamId: Id; shopId: Id }, input: { canonicalKey: string; title: string; area: string; status?: SopStatus; markdown: string; changeSummary: string }): Promise<{ sop: CanonicalSopDoc; version: SopVersion }>;
  createSopVersion(scope: { teamId: Id; shopId: Id }, canonicalSopId: Id, input: { markdown: string; changeSummary: string }): Promise<SopVersion>; // append-only

  upsertShopOverlay(scope: { teamId: Id; shopId: Id }, canonicalSopId: Id, input: { markdown: string; changeSummary: string }): Promise<ShopSopOverlay>; // append-only overlay version

  linkSop(scope: { teamId: Id; shopId: Id }, input: { canonicalSopId: Id; linkType: SopLinkType; linkKey: string }): Promise<SopLink>;
  unlinkSop(scope: { teamId: Id; shopId: Id }, input: { canonicalSopId: Id; linkType: SopLinkType; linkKey: string }): Promise<void>;
}
```

### TeamRepository (minimal)

```ts
interface TeamRepository {
  getCurrentTeam(): Promise<{ teamId: Id; name: string }>; // MVP stub
  listMembers(teamId: Id): Promise<{ userId: Id; role: Role; displayName: string }[]>; // MVP stub
}
```

### UserRepository (minimal; can be stubbed)

```ts
interface UserRepository {
  getCurrentUser(): Promise<{ userId: Id; displayName: string }>; // MVP stub
}
```

## 1.5) Auth + Shop Onboarding repositories (Firebase)
> These repositories enable multi-tenant onboarding while keeping job/event persistence behind the existing repo boundary.

### AuthRepository

```ts
type AuthUser = {
  uid: Id;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
};

interface AuthRepository {
  // Subscribe to auth state changes (Firebase Auth).
  onAuthStateChanged(handler: (user: AuthUser | null) => void): () => void;

  signInWithGoogle(): Promise<AuthUser>;
  signInWithEmail(email: string, password: string): Promise<AuthUser>;
  signUpWithEmail(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
}
```

### ShopRepository

```ts
type Shop = { id: Id; name: string; createdAt: ISODateTime; createdByUid: Id };

interface ShopRepository {
  createShop(input: { name: string }): Promise<Shop>;
  getShop(shopId: Id): Promise<Shop | null>;
}
```

### MembershipRepository

```ts
type Role = 'Owner' | 'Lead' | 'Contributor';
type Membership = { shopId: Id; uid: Id; role: Role; createdAt: ISODateTime; userEmail?: string; userDisplayName?: string };

interface MembershipRepository {
  // Returns all shops the user belongs to.
  listMembershipsForUser(uid: Id): Promise<Membership[]>;

  // Admin screen support
  listMembers(shopId: Id): Promise<Membership[]>;
}
```

### InviteRepository

```ts
type Invite = {
  id: Id;
  shopId: Id;
  role: Role;
  usesRemaining: number;
  expiresAt: ISODateTime;
  revoked: boolean;
  createdAt: ISODateTime;
  createdByUid: Id;
};

interface InviteRepository {
  createInvite(shopId: Id, input: { role: Role; usesRemaining?: number; expiresInDays?: number }): Promise<Invite>;

  // Preferred safety: Firestore transaction (or Cloud Function later).
  redeemInvite(inviteId: Id, uid: Id): Promise<{ shopId: Id; membershipCreated: boolean }>;
}
```

### Onboarding flow (binding)
- **Create shop**
  - Create `shops/{shopId}`
  - Create `shops/{shopId}/members/{uid}` with role=`Owner`
  - Set active shop context to `shopId`
- **Join via invite**
  - Validate invite: exists, not expired, not revoked, `usesRemaining > 0`
  - In a transaction: decrement `usesRemaining`; create `shops/{shopId}/members/{uid}` if absent
  - Set active shop context to `shopId`

## 2) Data Flow: Website Contact Form → Inbox → Draft Job

### Expected contact form fields
- Required:
  - `timestamp` (ISO or epoch)
  - `message` (string)
- Recommended:
  - `name`
  - `email`
- Optional:
  - `phone`
  - `address`
  - `subject`

### Normalization rules (deterministic)
- Trim whitespace on all strings; collapse repeated spaces.
- Lowercase + trim email.
- Strip obvious “Sent from my iPhone” trailers *(Assumption)*.
- Create a `dedupeKey`:
  - `hash(lower(email) + '|' + normalize(message).slice(0, 200))`
  - Dedupe window: 24h *(Assumption)*

### Classification heuristics (deterministic first; AI later)
Classify as:
- **noise** if:
  - contains known spam patterns/URLs or empty/garbage message *(Assumption)*
- **quote_request** if:
  - subject/message contains “quote”, “estimate”, “price”, “how much”
  - OR message includes measurements/address keywords (“sq ft”, “inches”, “kitchen”, “vanity”, “countertop”, “backsplash”)
- **general_inquiry** otherwise

### Conversion behavior: Quote Request → Draft Job (stage=QUOTE)
When `convertToDraftJob(...)` is called:
- Create Job:
  - `createdFromInboxId = submissionId`
  - `title` defaults to `subject` else first 6–10 words of message *(Assumption)*.
- Append initial events (append-only audit trail):
  1) `CREATED_FROM_INBOX` payload: `{ submissionId, classification }`
  2) `STAGE_SET` payload: `{ stage: 'QUOTE' }`
  3) `FLAGS_UPDATED` payload: `{ flagsAdded: ['SCOPE_UNCLEAR_FROM_INTAKE'], flagsRemoved: [] }`
  4) `DUE_SET` payload: `{ dueBucket: input.dueBucket ?? 'THIS_WEEK', dueDate?: input.dueDate }`
  5) `NOTE_ADDED` payload: `{ text: 'Draft job created from inbox submission.' }`
- Generate initial questions checklist (deterministic):
  - Always include: QUOTE_Q1..QUOTE_Q6 from `30_data_spec.md`
  - Mark unanswered ones as “open”

## 3) Event Types

### EventType enum (10–20)

```ts
enum EventType {
  JOB_CREATED,
  NOTE_ADDED,

  STAGE_SET,
  STAGE_ADVANCED,

  DUE_SET,          // bucket or explicit date
  PRIORITY_CHANGED, // optional; lightweight

  FLAGS_UPDATED,
  BLOCKED_SET,
  BLOCKED_CLEARED,

  RISK_ADDED,       // optional manual risk event
  RISK_STATUS_SET,  // mitigate/ack

  CREATED_FROM_INBOX,
  INBOX_CLASSIFIED,
  INBOX_IGNORED,
  INBOX_LINKED_TO_JOB,

  BINARY_QUESTION_ANSWERED, // captures explicit yes/no (or controlled choice) answers
  AI_SUGGESTION_RECORDED, // record human-confirmed AI proposal/choice

  // SOPs (Living SOPs)
  SOP_CANONICAL_CREATED,
  SOP_VERSION_CREATED,
  SOP_OVERLAY_VERSION_CREATED,
  SOP_LINK_CREATED,
  SOP_LINK_REMOVED,
  SOP_PROPOSAL_APPLIED,
}
```

### EventType payload requirements + derived-state implications

- **JOB_CREATED**
  - **payload required**: `{ title: string, createdFromInboxId?: string }`
  - **implies**: job exists; default stage=INTAKE unless stage set event follows
- **NOTE_ADDED**
  - **payload required**: `{ text: string }`
  - **implies**: updates `lastEventAt`
- **STAGE_SET**
  - **payload required**: `{ stage: Stage }`
  - **implies**: derived stage becomes payload.stage
- **STAGE_ADVANCED**
  - **payload required**: `{ from: Stage, to: Stage, overrideMissingInputs?: boolean }`
  - **implies**: derived stage becomes `to`; may record “override” for soft gates
- **DUE_SET**
  - **payload required**: `{ dueBucket: DueBucket, dueDate?: ISODateTime }`
  - **implies**: derived due fields updated
- **PRIORITY_CHANGED** *(optional)*
  - **payload required**: `{ priority: 'low'|'normal'|'high' }`
  - **implies**: affects Today ranking tie-breakers
- **FLAGS_UPDATED**
  - **payload required**: `{ flagsAdded: string[], flagsRemoved: string[] }`
  - **implies**: derived flag set changes
- **BLOCKED_SET**
  - **payload required**: `{ reason?: string, flags?: string[] }`
  - **implies**: derived `blocked=true`
- **BLOCKED_CLEARED**
  - **payload required**: `{ note?: string }`
  - **implies**: derived `blocked=false`
- **RISK_ADDED** *(optional manual)*
  - **payload required**: `{ label: string, level?: RiskLevel }`
  - **implies**: additional risk surface; deterministic risks still apply
- **RISK_STATUS_SET**
  - **payload required**: `{ riskId: string, status: 'open'|'acknowledged'|'mitigated' }`
  - **implies**: risk status update in derived risk list
- **CREATED_FROM_INBOX**
  - **payload required**: `{ submissionId: string, classification: string }`
  - **implies**: traceability; enables Inbox → Job linking view
- **INBOX_CLASSIFIED**
  - **payload required**: `{ submissionId: string, classification: InboxSubmission['classification'] }`
  - **implies**: updates inbox classification and/or audit trail
- **INBOX_IGNORED**
  - **payload required**: `{ submissionId: string, reason?: string }`
  - **implies**: inbox triageState becomes ignored
- **INBOX_LINKED_TO_JOB**
  - **payload required**: `{ submissionId: string }`
  - **implies**: inbox triageState becomes done; job traceability established
- **AI_SUGGESTION_RECORDED**
  - **payload required**: `{ suggestionId: string, text: string, choice?: string }`
  - **implies**: audit record only; may accompany a human-confirmed append of another event

- **BINARY_QUESTION_ANSWERED**
  - **payload required**: `{ questionId: string, stage: Stage, answer: 'Yes' | 'No' | string }`
  - **implies**: no direct state mutation; updates deterministic learning signals (e.g., repeated “No” answers)

#### SOP events (append-only)
- **SOP_CANONICAL_CREATED**
  - **payload required**: `{ canonicalSopId: string, canonicalKey: string, title: string }`
  - **implies**: canonical SOP exists (versions follow)
- **SOP_VERSION_CREATED**
  - **payload required**: `{ canonicalSopId: string, versionId: string, version: number, changeSummary: string }`
  - **implies**: latest canonical version may change “effective SOP”
- **SOP_OVERLAY_VERSION_CREATED**
  - **payload required**: `{ canonicalSopId: string, overlayId: string, overlayVersion: number, changeSummary: string }`
  - **implies**: shop effective SOP changes (overlay appended)
- **SOP_LINK_CREATED**
  - **payload required**: `{ canonicalSopId: string, linkType: string, linkKey: string }`
  - **implies**: SOP becomes discoverable from linked entity (stage/flag/question/event/job)
- **SOP_LINK_REMOVED**
  - **payload required**: `{ canonicalSopId: string, linkType: string, linkKey: string }`
  - **implies**: link removed (non-destructive history still exists via events/log)
- **SOP_PROPOSAL_APPLIED**
  - **payload required**: `{ proposalId: string, canonicalSopId: string, overlayVersionCreated: number }`
  - **implies**: proposal was human-confirmed and resulted in a new overlay version

## 4) Backend-Agnostic Notes

- **MVP (local in-memory adapter)**: implement repositories as in-memory arrays; use deterministic seed data; React Query calls repository methods; projector derives `JobView` from jobs + events + deterministic risk rules.
- **Later (Firestore/REST)**:
  - Keep the same repository interfaces.
  - Decide whether projection lives server-side (preferred for consistency) or stays client-side (OK for small teams).
  - Event append remains the single write primitive; storage/persistence changes behind the repo boundary only.



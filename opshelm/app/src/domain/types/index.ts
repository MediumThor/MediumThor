export type Scope = { teamId: string; shopId: string };

export type Stage = 'INTAKE' | 'QUOTE' | 'TEMPLATE' | 'CAD' | 'CUT' | 'CNC' | 'POLISH' | 'INSTALL' | 'DONE';

export type DueBucket = 'TODAY' | 'THIS_WEEK' | 'NEXT_WEEK' | 'BACKLOG';

export type RiskLevel = 'LOW' | 'MED' | 'HIGH';

export type ProblemFlag =
  | 'SCOPE_UNCLEAR_FROM_INTAKE'
  | 'CUSTOMER_UNRESPONSIVE'
  | 'ADDRESS_MISSING_OR_INVALID'
  | 'MISSING_MEASUREMENTS'
  | 'EDGE_PROFILE_UNCONFIRMED'
  | 'SEAM_LOCATION_UNAPPROVED'
  | 'BACKSPLASH_HEIGHT_UNKNOWN'
  | 'APPLIANCE_SPECS_MISSING'
  | 'SINK_MODEL_MISSING'
  | 'FAUCET_HOLE_COUNT_UNKNOWN'
  | 'CUTOUT_POSITION_UNCONFIRMED'
  | 'TEMPLATE_NOT_COMPLETE'
  | 'SITE_NOT_READY_FOR_TEMPLATE'
  | 'SLAB_NOT_ALLOCATED'
  | 'SLAB_DEFECT_FOUND'
  | 'TOOLING_MISSING'
  | 'NEED_GROMMETS'
  | 'INSTALL_ACCESS_UNCONFIRMED'
  | 'CABINETS_NOT_READY_FOR_INSTALL'
  | 'MISSING_SINK'
  | 'OTHER_NEEDS_REVIEW';

export type JobStatus = 'open' | 'in_progress' | 'blocked' | 'done';

export type EventType =
  | 'JOB_CREATED'
  | 'NOTE_ADDED'
  | 'STAGE_SET'
  | 'STAGE_ADVANCED'
  | 'DUE_SET'
  | 'FLAGS_UPDATED'
  | 'BLOCKED_SET'
  | 'BLOCKED_CLEARED'
  | 'RISK_STATUS_SET'
  | 'CREATED_FROM_INBOX'
  | 'INBOX_LINKED_TO_JOB'
  | 'BINARY_QUESTION_ANSWERED'
  | 'AI_SUGGESTION_RECORDED'
  | 'SOP_CANONICAL_CREATED'
  | 'SOP_VERSION_CREATED'
  | 'SOP_OVERLAY_VERSION_CREATED'
  | 'SOP_LINK_CREATED'
  | 'SOP_LINK_REMOVED'
  | 'SOP_PROPOSAL_APPLIED';

export type Actor = { kind: 'human' | 'system' | 'ai_stub'; userId?: string };

export interface Job {
  id: string;
  teamId: string;
  shopId: string;
  title: string;
  createdAt: string; // ISO
  createdFromInboxId?: string;
}

export interface Event {
  id: string;
  teamId: string;
  shopId: string;
  jobId: string;
  type: EventType;
  at: string; // ISO
  actor: Actor;
  payload: Record<string, unknown>;
}

export interface RiskItem {
  id: string;
  teamId: string;
  shopId: string;
  jobId: string;
  level: RiskLevel;
  ruleId: string;
  reasons: string[];
  suggestedNextAction: string;
  status: 'open' | 'acknowledged' | 'mitigated';
  createdAt: string; // ISO
}

export interface InboxSubmission {
  id: string;
  teamId: string;
  shopId: string;
  receivedAt: string; // ISO
  source?: 'website_contact_form';
  fromName?: string;
  fromEmail?: string;
  fromPhone?: string;
  subject?: string;
  message: string;
  address?: string;
  triageState: 'new' | 'in_review' | 'done' | 'ignored'; // MVP local-only state
  classification?: 'quote_request' | 'general_inquiry' | 'noise' | 'unclassified';
  dedupeKey?: string;
}

export interface AISuggestion {
  id: string;
  teamId: string;
  shopId: string;
  jobId?: string;
  createdAt: string; // ISO
  kind: 'proposal' | 'binary_question';
  text: string;
  options?: [string, string] | [string, string, string];
  proposedEvent?: { type: EventType; payload: Record<string, unknown> };
  requiresHumanConfirm: true;
}

export interface JobView {
  id: string;
  teamId: string;
  shopId: string;
  title: string;
  status: JobStatus;
  stage: Stage;
  dueBucket: DueBucket;
  dueDate?: string; // ISO
  blocked: boolean;
  problemFlags: ProblemFlag[];
  riskLevel: RiskLevel;
  lastEventAt: string; // ISO
}

export interface JobDetail {
  job: Job;
  jobView: JobView;
  events: Event[]; // newest first
  risks: RiskItem[];
  aiSuggestions: AISuggestion[];
}

export * from './sops';
export * from './tenant';

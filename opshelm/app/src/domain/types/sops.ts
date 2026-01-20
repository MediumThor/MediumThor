import type { EventType, Scope, Stage } from './index';

export type SopStatus = 'DRAFT' | 'ACTIVE' | 'DEPRECATED';

export type SopLinkType = 'STAGE' | 'PROBLEM_FLAG' | 'BINARY_QUESTION' | 'EVENT_TYPE' | 'JOB';

export type CanonicalSopDoc = {
  id: string;
  canonicalKey: string; // stable semantic key for reuse across shops
  title: string;
  area: 'STAGE' | 'SAFETY' | 'QUALITY' | 'TOOLS' | 'INSTALL' | 'GENERAL';
  status: SopStatus;
  createdAt: string; // ISO
};

export type SopVersion = {
  id: string;
  canonicalSopId: string;
  version: number; // monotonic per SOP
  createdAt: string; // ISO
  author: { kind: 'human' | 'system'; userId?: string };
  markdown: string;
  changeSummary: string;
};

export type ShopSopOverlay = {
  id: string;
  teamId: Scope['teamId'];
  shopId: Scope['shopId'];
  canonicalSopId: string;
  overlayVersion: number; // monotonic per (shop, sop)
  createdAt: string; // ISO
  author: { kind: 'human' | 'system'; userId?: string };
  markdown: string;
  changeSummary: string;
};

export type SopLink = {
  id: string;
  teamId: Scope['teamId'];
  shopId: Scope['shopId'];
  canonicalSopId: string;
  linkType: SopLinkType;
  linkKey: string; // Stage, ProblemFlag, QuestionId, EventType, JobId
  createdAt: string; // ISO
};

export type EffectiveSop = {
  scope: Scope;
  canonical: CanonicalSopDoc;
  canonicalVersion: SopVersion;
  overlay?: ShopSopOverlay;
  effectiveMarkdown: string;
  links: SopLink[];
};

export type SopInsights = {
  scope: Scope;
  window: 'ALL_TIME' | 'LAST_30_DAYS';
  flagsByStage: Record<Stage, Record<string, number>>;
  topFlagsByStage: { stage: Stage; flag: string; count: number }[];
  repeatedNoAnswers: { questionId: string; stage: Stage; count: number }[];
};

export type SopUpdateProposal = {
  id: string;
  scope: Scope;
  canonicalSopId: string;
  createdAt: string; // ISO
  text: string;
  rationale: string;
  proposedOverlayPatch: { appendMarkdown: string; changeSummary: string };
  requiresHumanConfirm: true;
};

export type SopListFilters = {
  search?: string;
  area?: CanonicalSopDoc['area'];
  status?: SopStatus;
};

export type SopLinkKey =
  | { type: 'STAGE'; stage: Stage }
  | { type: 'EVENT_TYPE'; eventType: EventType }
  | { type: 'JOB'; jobId: string }
  | { type: 'BINARY_QUESTION'; questionId: string }
  | { type: 'PROBLEM_FLAG'; flag: string };


import type {
  AISuggestion,
  CanonicalSopDoc,
  DueBucket,
  Event,
  EffectiveSop,
  InboxSubmission,
  Job,
  JobDetail,
  JobView,
  ProblemFlag,
  ShopSopOverlay,
  SopInsights,
  SopLink,
  SopLinkType,
  SopListFilters,
  SopStatus,
  SopUpdateProposal,
  SopVersion,
  RiskItem,
  RiskLevel,
  Scope,
  Stage,
} from '../../../domain/types';
import { projectJobView } from '../../../domain/derive/projectJobView';
import { buildEffectiveSop } from '../../../domain/derive/effectiveSop';
import { makeId } from '../../../shared/utils/id';
import { nowIso } from '../../../shared/utils/time';
import { getSeedData, getSeedDataForScope } from '../seed/seedData';
import { getSopSeedData } from '../seed/sopSeed';

type Seed = ReturnType<typeof getSeedData>;

function dueRank(d: DueBucket): number {
  switch (d) {
    case 'TODAY':
      return 0;
    case 'THIS_WEEK':
      return 1;
    case 'NEXT_WEEK':
      return 2;
    case 'BACKLOG':
      return 3;
  }
}

function stageUrgency(s: Stage): number {
  // Higher first (INSTALL most urgent)
  switch (s) {
    case 'INSTALL':
      return 8;
    case 'POLISH':
      return 7;
    case 'CNC':
      return 6;
    case 'CUT':
      return 5;
    case 'CAD':
      return 4;
    case 'TEMPLATE':
      return 3;
    case 'QUOTE':
      return 2;
    case 'INTAKE':
      return 1;
    case 'DONE':
      return 0;
  }
}

function riskRank(r: RiskLevel): number {
  switch (r) {
    case 'HIGH':
      return 2;
    case 'MED':
      return 1;
    case 'LOW':
      return 0;
  }
}

export class LocalRepo {
  private jobs: Job[];
  private events: Event[];
  private inbox: InboxSubmission[];
  private canonicalSops: CanonicalSopDoc[];
  private sopVersions: SopVersion[];
  private overlays: ShopSopOverlay[];
  private sopLinks: SopLink[];

  constructor(seed: Seed = getSeedData()) {
    this.jobs = [...seed.jobs];
    this.events = [...seed.events];
    this.inbox = [...seed.inbox];

    const sopSeed = getSopSeedData();
    this.canonicalSops = [...sopSeed.canonical];
    this.sopVersions = [...sopSeed.versions];
    this.overlays = [...sopSeed.overlays];
    this.sopLinks = [...sopSeed.links];
  }

  private ensureSeed(scope: Scope) {
    // Only seed the built-in demo shop. Real/new shops should start empty.
    if (!(scope.teamId === 'team_demo' && scope.shopId === 'shop_demo')) return;
    const hasAny = this.jobs.some((j) => j.teamId === scope.teamId && j.shopId === scope.shopId);
    if (hasAny) return;
    const seed = getSeedDataForScope(scope);
    this.jobs.push(...seed.jobs);
    this.events.push(...seed.events);
    this.inbox.push(...seed.inbox);
  }

  listJobs(scope: Scope): Job[] {
    this.ensureSeed(scope);
    return this.jobs.filter((j) => j.teamId === scope.teamId && j.shopId === scope.shopId);
  }

  listEvents(scope: Scope): Event[] {
    this.ensureSeed(scope);
    return this.events.filter((e) => e.teamId === scope.teamId && e.shopId === scope.shopId);
  }

  listInbox(scope: Scope, triageState?: InboxSubmission['triageState']): InboxSubmission[] {
    this.ensureSeed(scope);
    return this.inbox
      .filter((s) => s.teamId === scope.teamId && s.shopId === scope.shopId)
      .filter((s) => (triageState ? s.triageState === triageState : true))
      .sort((a, b) => (a.receivedAt < b.receivedAt ? 1 : -1));
  }

  listRisks(scope: Scope): RiskItem[] {
    this.ensureSeed(scope);
    return this.deriveRisks(scope);
  }

  getJobDetail(scope: Scope, jobId: string): JobDetail | null {
    this.ensureSeed(scope);
    const job = this.jobs.find((j) => j.teamId === scope.teamId && j.shopId === scope.shopId && j.id === jobId);
    if (!job) return null;

    const events = this.events
      .filter((e) => e.teamId === scope.teamId && e.shopId === scope.shopId && e.jobId === jobId)
      .sort((a, b) => (a.at < b.at ? 1 : -1)); // newest first

    const risks = this.deriveRisks(scope).filter((r) => r.jobId === jobId);
    const riskLevel = risks.reduce<RiskLevel>((acc, r) => (riskRank(r.level) > riskRank(acc) ? r.level : acc), 'LOW');
    const jobView = projectJobView(job, [...events].reverse(), riskLevel);
    const aiSuggestions = this.deriveAiSuggestions(scope, jobView, events);

    return { job, jobView, events, risks, aiSuggestions };
  }

  listJobViews(scope: Scope): JobView[] {
    this.ensureSeed(scope);
    const eventsByJob = this.eventsByJob(scope);

    // First pass: compute derived job state WITHOUT risks (riskLevel placeholder).
    const baseViews = this.jobs
      .filter((j) => j.teamId === scope.teamId && j.shopId === scope.shopId)
      .map((job) => {
        const evts = (eventsByJob.get(job.id) ?? []).sort((a, b) => (a.at > b.at ? 1 : -1)); // oldest first
        return projectJobView(job, evts, 'LOW');
      });

    // Second pass: compute deterministic risks from derived state (no recursion).
    const risks = this.deriveRisks(scope, baseViews);
    const topRiskByJob = new Map<string, RiskLevel>();
    for (const r of risks) {
      if (r.status === 'mitigated') continue;
      const existing = topRiskByJob.get(r.jobId) ?? 'LOW';
      if (riskRank(r.level) > riskRank(existing)) topRiskByJob.set(r.jobId, r.level);
    }

    // Third pass: re-project views with the computed risk level.
    const views = this.jobs
      .filter((j) => j.teamId === scope.teamId && j.shopId === scope.shopId)
      .map((job) => {
        const evts = (eventsByJob.get(job.id) ?? []).sort((a, b) => (a.at > b.at ? 1 : -1)); // oldest first
        const riskLevel = topRiskByJob.get(job.id) ?? 'LOW';
        return projectJobView(job, evts, riskLevel);
      });

    // Today ranking (deterministic) per `30_data_spec.md`.
    return views.sort((a, b) => {
      const dr = dueRank(a.dueBucket) - dueRank(b.dueBucket);
      if (dr !== 0) return dr;

      const su = stageUrgency(b.stage) - stageUrgency(a.stage);
      if (su !== 0) return su;

      const rr = riskRank(b.riskLevel) - riskRank(a.riskLevel);
      if (rr !== 0) return rr;

      const blockedBoost =
        (a.blocked && (a.dueBucket === 'TODAY' || a.dueBucket === 'THIS_WEEK') ? 1 : 0) -
        (b.blocked && (b.dueBucket === 'TODAY' || b.dueBucket === 'THIS_WEEK') ? 1 : 0);
      if (blockedBoost !== 0) return blockedBoost ? -1 : 1;

      // Older updates rise when due is soon
      if (a.dueBucket === 'TODAY' || a.dueBucket === 'THIS_WEEK') {
        if (a.lastEventAt !== b.lastEventAt) return a.lastEventAt < b.lastEventAt ? -1 : 1;
      }

      return a.id < b.id ? -1 : 1;
    });
  }

  private eventsByJob(scope: Scope): Map<string, Event[]> {
    const eventsByJob = new Map<string, Event[]>();
    for (const e of this.events) {
      if (e.teamId !== scope.teamId || e.shopId !== scope.shopId) continue;
      const list = eventsByJob.get(e.jobId) ?? [];
      list.push(e);
      eventsByJob.set(e.jobId, list);
    }
    return eventsByJob;
  }

  appendEvent(scope: Scope, jobId: string, input: { type: Event['type']; payload: Record<string, unknown> }): Event {
    this.ensureSeed(scope);
    const evt: Event = {
      id: makeId('evt'),
      teamId: scope.teamId,
      shopId: scope.shopId,
      jobId,
      type: input.type,
      at: nowIso(),
      actor: { kind: 'human' },
      payload: input.payload,
    };
    this.events.push(evt);
    return evt;
  }

  createJob(scope: Scope, title: string, stage: Stage, dueBucket: DueBucket): Job {
    this.ensureSeed(scope);
    const job: Job = { id: makeId('job'), teamId: scope.teamId, shopId: scope.shopId, title, createdAt: nowIso() };
    this.jobs.push(job);
    this.appendEvent(scope, job.id, { type: 'JOB_CREATED', payload: { title } });
    this.appendEvent(scope, job.id, { type: 'STAGE_SET', payload: { stage } });
    this.appendEvent(scope, job.id, { type: 'DUE_SET', payload: { dueBucket } });
    return job;
  }

  setInboxTriage(scope: Scope, submissionId: string, triageState: InboxSubmission['triageState']): void {
    const sub = this.inbox.find((s) => s.teamId === scope.teamId && s.shopId === scope.shopId && s.id === submissionId);
    if (!sub) return;
    sub.triageState = triageState;
  }

  linkInboxToJob(scope: Scope, submissionId: string, jobId: string): void {
    // For MVP, linking is an append-only event on the job, and local triage state update on inbox.
    this.appendEvent(scope, jobId, { type: 'INBOX_LINKED_TO_JOB', payload: { submissionId } });
    this.setInboxTriage(scope, submissionId, 'done');
  }

  // --- SOPs (Living SOPs) ---

  listSops(_scope: Scope, filter?: SopListFilters): CanonicalSopDoc[] {
    const q = filter?.search?.trim().toLowerCase();
    return this.canonicalSops
      .filter((s) => (filter?.status ? s.status === filter.status : true))
      .filter((s) => (filter?.area ? s.area === filter.area : true))
      .filter((s) => (q ? s.title.toLowerCase().includes(q) || s.canonicalKey.toLowerCase().includes(q) : true))
      .sort((a, b) => (a.title < b.title ? -1 : 1));
  }

  getSop(scope: Scope, canonicalSopId: string): {
    canonical: CanonicalSopDoc;
    versions: SopVersion[]; // newest first
    overlayHistory: ShopSopOverlay[]; // newest first
    links: SopLink[];
    effective: EffectiveSop;
    insights: SopInsights;
    proposals: SopUpdateProposal[];
  } {
    const canonical = this.canonicalSops.find((s) => s.id === canonicalSopId);
    if (!canonical) throw new Error('SOP not found');

    const versions = this.sopVersions
      .filter((v) => v.canonicalSopId === canonicalSopId)
      .sort((a, b) => (a.version < b.version ? 1 : -1));

    const canonicalVersion = versions[0];
    if (!canonicalVersion) throw new Error('SOP has no version');

    const overlayHistory = this.overlays
      .filter((o) => o.teamId === scope.teamId && o.shopId === scope.shopId && o.canonicalSopId === canonicalSopId)
      .sort((a, b) => (a.overlayVersion < b.overlayVersion ? 1 : -1));
    const overlay = overlayHistory[0];

    const links = this.sopLinks
      .filter((l) => l.teamId === scope.teamId && l.shopId === scope.shopId && l.canonicalSopId === canonicalSopId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

    const effective = buildEffectiveSop({ scope, canonical, canonicalVersion, overlay, links });
    const insights = this.getSopInsights(scope);
    const proposals = this.listSopUpdateProposals(scope, insights);

    return { canonical, versions, overlayHistory, links, effective, insights, proposals };
  }

  createCanonicalSop(
    scope: Scope,
    input: { canonicalKey: string; title: string; area: CanonicalSopDoc['area']; status?: SopStatus; markdown: string; changeSummary: string },
  ): { sop: CanonicalSopDoc; version: SopVersion } {
    const sop: CanonicalSopDoc = {
      id: makeId('sop'),
      canonicalKey: input.canonicalKey,
      title: input.title,
      area: input.area,
      status: input.status ?? 'DRAFT',
      createdAt: nowIso(),
    };
    this.canonicalSops.push(sop);
    const version = this.createSopVersion(scope, sop.id, { markdown: input.markdown, changeSummary: input.changeSummary });

    this.events.push({
      id: makeId('evt'),
      teamId: scope.teamId,
      shopId: scope.shopId,
      jobId: 'job__none',
      type: 'SOP_CANONICAL_CREATED',
      at: nowIso(),
      actor: { kind: 'system' },
      payload: { canonicalSopId: sop.id, canonicalKey: sop.canonicalKey, title: sop.title },
    });

    return { sop, version };
  }

  createSopVersion(scope: Scope, canonicalSopId: string, input: { markdown: string; changeSummary: string }): SopVersion {
    const existing = this.sopVersions.filter((v) => v.canonicalSopId === canonicalSopId);
    const nextVersion = (existing.reduce((m, v) => Math.max(m, v.version), 0) || 0) + 1;
    const v: SopVersion = {
      id: makeId('sopv'),
      canonicalSopId,
      version: nextVersion,
      createdAt: nowIso(),
      author: { kind: 'human' },
      markdown: input.markdown,
      changeSummary: input.changeSummary,
    };
    this.sopVersions.push(v);
    this.events.push({
      id: makeId('evt'),
      teamId: scope.teamId,
      shopId: scope.shopId,
      jobId: 'job__none',
      type: 'SOP_VERSION_CREATED',
      at: nowIso(),
      actor: { kind: 'human' },
      payload: { canonicalSopId, versionId: v.id, version: v.version, changeSummary: v.changeSummary },
    });
    return v;
  }

  upsertShopOverlay(scope: Scope, canonicalSopId: string, input: { markdown: string; changeSummary: string }): ShopSopOverlay {
    const existing = this.overlays.filter((o) => o.teamId === scope.teamId && o.shopId === scope.shopId && o.canonicalSopId === canonicalSopId);
    const nextVersion = (existing.reduce((m, o) => Math.max(m, o.overlayVersion), 0) || 0) + 1;
    const o: ShopSopOverlay = {
      id: makeId('overlay'),
      teamId: scope.teamId,
      shopId: scope.shopId,
      canonicalSopId,
      overlayVersion: nextVersion,
      createdAt: nowIso(),
      author: { kind: 'human' },
      markdown: input.markdown,
      changeSummary: input.changeSummary,
    };
    this.overlays.push(o);
    this.events.push({
      id: makeId('evt'),
      teamId: scope.teamId,
      shopId: scope.shopId,
      jobId: 'job__none',
      type: 'SOP_OVERLAY_VERSION_CREATED',
      at: nowIso(),
      actor: { kind: 'human' },
      payload: { canonicalSopId, overlayId: o.id, overlayVersion: o.overlayVersion, changeSummary: o.changeSummary },
    });
    return o;
  }

  linkSop(scope: Scope, input: { canonicalSopId: string; linkType: SopLinkType; linkKey: string }): SopLink {
    const exists = this.sopLinks.some(
      (l) => l.teamId === scope.teamId && l.shopId === scope.shopId && l.canonicalSopId === input.canonicalSopId && l.linkType === input.linkType && l.linkKey === input.linkKey,
    );
    if (exists) throw new Error('Link already exists');

    const link: SopLink = {
      id: makeId('link'),
      teamId: scope.teamId,
      shopId: scope.shopId,
      canonicalSopId: input.canonicalSopId,
      linkType: input.linkType,
      linkKey: input.linkKey,
      createdAt: nowIso(),
    };
    this.sopLinks.push(link);
    this.events.push({
      id: makeId('evt'),
      teamId: scope.teamId,
      shopId: scope.shopId,
      jobId: 'job__none',
      type: 'SOP_LINK_CREATED',
      at: nowIso(),
      actor: { kind: 'human' },
      payload: { canonicalSopId: input.canonicalSopId, linkType: input.linkType, linkKey: input.linkKey },
    });
    return link;
  }

  unlinkSop(scope: Scope, input: { canonicalSopId: string; linkType: SopLinkType; linkKey: string }): void {
    const before = this.sopLinks.length;
    this.sopLinks = this.sopLinks.filter(
      (l) => !(l.teamId === scope.teamId && l.shopId === scope.shopId && l.canonicalSopId === input.canonicalSopId && l.linkType === input.linkType && l.linkKey === input.linkKey),
    );
    if (this.sopLinks.length === before) return;
    this.events.push({
      id: makeId('evt'),
      teamId: scope.teamId,
      shopId: scope.shopId,
      jobId: 'job__none',
      type: 'SOP_LINK_REMOVED',
      at: nowIso(),
      actor: { kind: 'human' },
      payload: { canonicalSopId: input.canonicalSopId, linkType: input.linkType, linkKey: input.linkKey },
    });
  }

  listSopsForLink(scope: Scope, input: { stage?: Stage; flags?: ProblemFlag[]; jobId?: string }): CanonicalSopDoc[] {
    const keys: { linkType: SopLinkType; linkKey: string }[] = [];
    if (input.stage) keys.push({ linkType: 'STAGE', linkKey: input.stage });
    if (input.jobId) keys.push({ linkType: 'JOB', linkKey: input.jobId });
    for (const f of input.flags ?? []) keys.push({ linkType: 'PROBLEM_FLAG', linkKey: f });

    const sopIds = new Set<string>();
    for (const k of keys) {
      for (const l of this.sopLinks) {
        if (l.teamId !== scope.teamId || l.shopId !== scope.shopId) continue;
        if (l.linkType === k.linkType && l.linkKey === k.linkKey) sopIds.add(l.canonicalSopId);
      }
    }
    return this.canonicalSops.filter((s) => sopIds.has(s.id));
  }

  getSopInsights(scope: Scope): SopInsights {
    // MVP: all-time counts, derived from job views (stage + flags).
    const views = this.listJobViews(scope);
    const flagsByStage: SopInsights['flagsByStage'] = {
      INTAKE: {},
      QUOTE: {},
      TEMPLATE: {},
      CAD: {},
      CUT: {},
      CNC: {},
      POLISH: {},
      INSTALL: {},
      DONE: {},
    };

    for (const v of views) {
      for (const f of v.problemFlags) {
        flagsByStage[v.stage][f] = (flagsByStage[v.stage][f] ?? 0) + 1;
      }
    }

    const topFlagsByStage: SopInsights['topFlagsByStage'] = [];
    for (const stage of Object.keys(flagsByStage) as Stage[]) {
      const entries = Object.entries(flagsByStage[stage]).sort((a, b) => b[1] - a[1]);
      for (const [flag, count] of entries.slice(0, 3)) topFlagsByStage.push({ stage, flag, count });
    }

    const noCounts = new Map<string, number>();
    for (const e of this.events) {
      if (e.teamId !== scope.teamId || e.shopId !== scope.shopId) continue;
      if (e.type !== 'BINARY_QUESTION_ANSWERED') continue;
      const answer = String(e.payload.answer ?? '');
      if (answer !== 'No') continue;
      const questionId = String(e.payload.questionId ?? '');
      const stage = String(e.payload.stage ?? '');
      if (!questionId || !stage) continue;
      const key = `${stage}::${questionId}`;
      noCounts.set(key, (noCounts.get(key) ?? 0) + 1);
    }

    const repeatedNoAnswers: SopInsights['repeatedNoAnswers'] = [...noCounts.entries()]
      .map(([k, count]) => {
        const [stage, questionId] = k.split('::');
        return { stage: stage as Stage, questionId, count };
      })
      .sort((a, b) => b.count - a.count);

    return {
      scope,
      window: 'ALL_TIME',
      flagsByStage,
      topFlagsByStage,
      repeatedNoAnswers,
    };
  }

  listSopUpdateProposals(scope: Scope, insights?: SopInsights): SopUpdateProposal[] {
    const i = insights ?? this.getSopInsights(scope);
    const proposals: SopUpdateProposal[] = [];

    const missingSinkAtInstall = i.flagsByStage.INSTALL['MISSING_SINK'] ?? 0;
    if (missingSinkAtInstall >= 1) {
      proposals.push({
        id: makeId('proposal'),
        scope,
        canonicalSopId: 'sop_003', // TEMPLATE_ON_SITE_CHECKS
        createdAt: nowIso(),
        text: 'Missing sink shows up at INSTALL. Add a sink check earlier at TEMPLATE.',
        rationale: `Observed MISSING_SINK at INSTALL (${missingSinkAtInstall}×).`,
        proposedOverlayPatch: {
          changeSummary: 'Add earlier sink check (proposal)',
          appendMarkdown: '- Proposed: Confirm sink model (or get sink on site) during TEMPLATE to prevent install-day blocks.',
        },
        requiresHumanConfirm: true,
      });
    }

    return proposals;
  }

  private deriveRisks(scope: Scope, viewsInput?: JobView[]): RiskItem[] {
    // Deterministic risks derived from derived job state (stage/flags/due/recency), not from risk itself.
    const views =
      viewsInput ??
      this.jobs
        .filter((j) => j.teamId === scope.teamId && j.shopId === scope.shopId)
        .map((job) => {
          const evts = this.events
            .filter((e) => e.teamId === scope.teamId && e.shopId === scope.shopId && e.jobId === job.id)
            .sort((a, b) => (a.at > b.at ? 1 : -1)); // oldest first
          return projectJobView(job, evts, 'LOW');
        });
    const now = nowIso();
    const risks: RiskItem[] = [];

    const mitigated = new Set<string>();
    for (const e of this.events) {
      if (e.teamId !== scope.teamId || e.shopId !== scope.shopId) continue;
      if (e.type !== 'RISK_STATUS_SET') continue;
      const ruleId = String(e.payload.ruleId ?? '');
      const status = String(e.payload.status ?? '');
      if (!ruleId) continue;
      if (status === 'mitigated') mitigated.add(`${e.jobId}::${ruleId}`);
    }

    for (const v of views) {
      const flags = new Set(v.problemFlags);
      const reasons: string[] = [];

      // Rule examples from `30_data_spec.md` (subset).
      if (v.dueBucket === 'TODAY' && (v.stage === 'QUOTE' || v.stage === 'TEMPLATE' || v.stage === 'CAD') && flags.has('TEMPLATE_NOT_COMPLETE')) {
        risks.push(
          makeRisk(
            scope,
            v.id,
            'HIGH',
            'RISK_01_TEMPLATE_TODAY_BLOCKER',
            ['Due today but template incomplete'],
            'Confirm template schedule or re-bucket due',
            mitigated,
          ),
        );
        continue;
      }

      if (v.stage === 'INSTALL' && (flags.has('MISSING_SINK') || flags.has('SINK_MODEL_MISSING'))) {
        risks.push(
          makeRisk(scope, v.id, 'HIGH', 'RISK_02_INSTALL_MISSING_SINK', ['Install stage but sink not confirmed'], 'Get sink model or ensure sink on site', mitigated),
        );
        continue;
      }

      if (v.stage === 'INSTALL' && flags.has('FAUCET_HOLE_COUNT_UNKNOWN')) {
        risks.push(
          makeRisk(scope, v.id, 'HIGH', 'RISK_03_INSTALL_HOLES_UNKNOWN', ['Install risk: faucet hole count unknown'], 'Confirm hole count/location now', mitigated),
        );
        continue;
      }

      if ((v.stage === 'CAD' || v.stage === 'CUT' || v.stage === 'CNC' || v.stage === 'POLISH' || v.stage === 'INSTALL') && flags.has('SEAM_LOCATION_UNAPPROVED')) {
        risks.push(
          makeRisk(scope, v.id, 'HIGH', 'RISK_04_CAD_SEAMS_UNAPPROVED', ['Seam location not approved'], 'Get seam approval before proceeding', mitigated),
        );
        continue;
      }

      if ((v.stage === 'POLISH' || v.stage === 'INSTALL') && flags.has('EDGE_PROFILE_UNCONFIRMED')) {
        risks.push(
          makeRisk(scope, v.id, 'HIGH', 'RISK_05_EDGE_UNCONFIRMED_LATE', ['Edge profile unconfirmed late in process'], 'Confirm edge profile immediately', mitigated),
        );
        continue;
      }

      if ((v.stage === 'CUT' || v.stage === 'CNC') && flags.has('SLAB_NOT_ALLOCATED')) {
        risks.push(
          makeRisk(scope, v.id, 'HIGH', 'RISK_06_SLAB_NOT_ALLOCATED_CUT', ['No slab allocated for production stage'], 'Allocate slab or pause schedule', mitigated),
        );
        continue;
      }

      // Generic recency risk for due-soon
      if ((v.dueBucket === 'TODAY' || v.dueBucket === 'THIS_WEEK') && minutesBetween(v.lastEventAt, now) > 60 * 48) {
        reasons.push('No update in 48h while due soon');
        risks.push(makeRisk(scope, v.id, 'MED', 'RISK_15_STALE_UPDATES_DUE_SOON', reasons, 'Log a quick update or re-bucket due', mitigated));
      }
    }

    return risks;
  }

  private deriveAiSuggestions(scope: Scope, jobView: JobView, eventsNewestFirst: Event[]): AISuggestion[] {
    // Deterministic stub engine (no API):
    // - Missing-input questions per stage (based on flags)
    // - Tradeoff options
    const createdAt = nowIso();
    const suggestions: AISuggestion[] = [];

    const missingScope = jobView.problemFlags.includes('SCOPE_UNCLEAR_FROM_INTAKE');
    const missingSink = jobView.problemFlags.includes('MISSING_SINK') || jobView.problemFlags.includes('SINK_MODEL_MISSING');

    // Missing-input question example (scope) — record only.
    if (missingScope && jobView.stage === 'QUOTE') {
      suggestions.push({
        id: makeId('ai'),
        teamId: scope.teamId,
        shopId: scope.shopId,
        jobId: jobView.id,
        createdAt,
        kind: 'binary_question',
        text: 'Do we have a clear scope summary?',
        options: ['Yes', 'No'],
        requiresHumanConfirm: true,
      });

      // A concrete proposal that can be applied (append-only note).
      suggestions.push({
        id: makeId('ai'),
        teamId: scope.teamId,
        shopId: scope.shopId,
        jobId: jobView.id,
        createdAt,
        kind: 'proposal',
        text: 'Propose logging a follow-up note: ask the customer 2–3 scope questions (what, where, constraints).',
        requiresHumanConfirm: true,
        proposedEvent: {
          type: 'NOTE_ADDED',
          payload: { text: 'Follow-up needed: clarify scope summary with 2–3 binary questions (what/where/constraints).' },
        },
      });
    }

    // Tradeoff options (A/B).
    suggestions.push({
      id: makeId('ai'),
      teamId: scope.teamId,
      shopId: scope.shopId,
      jobId: jobView.id,
      createdAt,
      kind: 'binary_question',
      text: 'Which tradeoff should we optimize for next?',
      options: ['Speed (ship sooner)', 'Certainty (reduce rework)'],
      requiresHumanConfirm: true,
    });

    // If missing sink at install, propose blocking the job until confirmed.
    if (missingSink && jobView.stage === 'INSTALL' && !jobView.blocked) {
      suggestions.push({
        id: makeId('ai'),
        teamId: scope.teamId,
        shopId: scope.shopId,
        jobId: jobView.id,
        createdAt,
        kind: 'proposal',
        text: 'Missing sink at install. Propose blocking until sink model/on-site is confirmed.',
        requiresHumanConfirm: true,
        proposedEvent: {
          type: 'BLOCKED_SET',
          payload: { reason: 'Install blocked: sink not confirmed', flags: ['MISSING_SINK'] },
        },
      });
    }

    // If no recent updates, suggest a quick note.
    const last = eventsNewestFirst[0];
    if (last && minutesBetween(last.at, createdAt) > 60 * 24) {
      suggestions.push({
        id: makeId('ai'),
        teamId: scope.teamId,
        shopId: scope.shopId,
        jobId: jobView.id,
        createdAt,
        kind: 'proposal',
        text: 'No update in >24h. Log a short note to keep the trail fresh.',
        requiresHumanConfirm: true,
        proposedEvent: {
          type: 'NOTE_ADDED',
          payload: { text: 'Quick note: no update in >24h. (Logged from AI advisory proposal.)' },
        },
      });
    }

    return suggestions;
  }
}

function makeRisk(
  scope: Scope,
  jobId: string,
  level: RiskLevel,
  ruleId: string,
  reasons: string[],
  suggestedNextAction: string,
  mitigated: Set<string>,
): RiskItem {
  const isMitigated = mitigated.has(`${jobId}::${ruleId}`);
  return {
    id: `risk_${jobId}_${ruleId}`,
    teamId: scope.teamId,
    shopId: scope.shopId,
    jobId,
    level,
    ruleId,
    reasons,
    suggestedNextAction,
    createdAt: nowIso(),
    status: isMitigated ? 'mitigated' : 'open',
  };
}

function minutesBetween(aIso: string, bIso: string): number {
  const a = Date.parse(aIso);
  const b = Date.parse(bIso);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.abs(b - a) / 60_000;
}


import type { DueBucket, Event, InboxSubmission, Job, ProblemFlag, Stage } from '../../../domain/types';

export function getSeedData(): { jobs: Job[]; events: Event[]; inbox: InboxSubmission[] } {
  return getSeedDataForScope({ teamId: 'team_demo', shopId: 'shop_demo' });
}

export function getSeedDataForScope(scope: { teamId: string; shopId: string }): { jobs: Job[]; events: Event[]; inbox: InboxSubmission[] } {
  const TEAM_ID = scope.teamId;
  const SHOP_ID = scope.shopId;
  const now = new Date();
  const iso = (d: Date) => d.toISOString();
  const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

  // Keep IDs stable per shop to avoid collisions when switching shops.
  const jid = (n: string) => `${SHOP_ID}_${n}`;
  const eid = (n: string) => `${SHOP_ID}_${n}`;
  const sid = (n: string) => `${SHOP_ID}_${n}`;

  const jobs: Job[] = [
    { id: jid('job_001'), teamId: TEAM_ID, shopId: SHOP_ID, title: 'Install: Kitchen countertops (Oak St)', createdAt: iso(minutesAgo(60 * 24 * 5)) },
    { id: jid('job_002'), teamId: TEAM_ID, shopId: SHOP_ID, title: 'CNC: Vanity cutouts (Unit 12)', createdAt: iso(minutesAgo(60 * 24 * 3)) },
    { id: jid('job_003'), teamId: TEAM_ID, shopId: SHOP_ID, title: 'Template: Measure backsplash (Pine Ave)', createdAt: iso(minutesAgo(60 * 24 * 2)) },
    { id: jid('job_004'), teamId: TEAM_ID, shopId: SHOP_ID, title: 'Quote: New quartz island (Maple Dr)', createdAt: iso(minutesAgo(60 * 24 * 1)) },
  ];

  const flags1: ProblemFlag[] = ['MISSING_SINK', 'FAUCET_HOLE_COUNT_UNKNOWN'];
  const flags2: ProblemFlag[] = ['SLAB_NOT_ALLOCATED'];

  const events: Event[] = [
    {
      id: eid('evt_001'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[0].id,
      type: 'JOB_CREATED',
      at: iso(minutesAgo(60 * 24 * 5)),
      actor: { kind: 'human' },
      payload: { title: jobs[0].title },
    },
    {
      id: eid('evt_002'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[0].id,
      type: 'DUE_SET',
      at: iso(minutesAgo(60 * 24 * 1)),
      actor: { kind: 'human' },
      payload: { dueBucket: 'TODAY' satisfies DueBucket },
    },
    {
      id: eid('evt_002b'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[0].id,
      type: 'STAGE_SET',
      at: iso(minutesAgo(60 * 24 * 1 - 10)),
      actor: { kind: 'human' },
      payload: { stage: 'INSTALL' satisfies Stage },
    },
    {
      id: eid('evt_003'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[0].id,
      type: 'FLAGS_UPDATED',
      at: iso(minutesAgo(120)),
      actor: { kind: 'human' },
      payload: { flagsAdded: flags1, flagsRemoved: [] },
    },
    {
      id: eid('evt_004'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[1].id,
      type: 'JOB_CREATED',
      at: iso(minutesAgo(60 * 24 * 3)),
      actor: { kind: 'human' },
      payload: { title: jobs[1].title },
    },
    {
      id: eid('evt_005'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[1].id,
      type: 'DUE_SET',
      at: iso(minutesAgo(60 * 24 * 3 - 30)),
      actor: { kind: 'human' },
      payload: { dueBucket: 'THIS_WEEK' satisfies DueBucket },
    },
    {
      id: eid('evt_005b'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[1].id,
      type: 'STAGE_SET',
      at: iso(minutesAgo(60 * 24 * 3 - 40)),
      actor: { kind: 'human' },
      payload: { stage: 'CNC' satisfies Stage },
    },
    {
      id: eid('evt_006'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[1].id,
      type: 'BLOCKED_SET',
      at: iso(minutesAgo(60 * 24 * 2)),
      actor: { kind: 'human' },
      payload: { reason: 'Waiting on slab allocation', flags: flags2 },
    },
    {
      id: eid('evt_007'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[1].id,
      type: 'FLAGS_UPDATED',
      at: iso(minutesAgo(60 * 24 * 2 - 20)),
      actor: { kind: 'human' },
      payload: { flagsAdded: flags2, flagsRemoved: [] },
    },
    {
      id: eid('evt_008'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[2].id,
      type: 'JOB_CREATED',
      at: iso(minutesAgo(60 * 24 * 2)),
      actor: { kind: 'human' },
      payload: { title: jobs[2].title },
    },
    {
      id: eid('evt_009'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[2].id,
      type: 'DUE_SET',
      at: iso(minutesAgo(60 * 24 * 2 - 10)),
      actor: { kind: 'human' },
      payload: { dueBucket: 'NEXT_WEEK' satisfies DueBucket },
    },
    {
      id: eid('evt_009b'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[2].id,
      type: 'STAGE_SET',
      at: iso(minutesAgo(60 * 24 * 2 - 20)),
      actor: { kind: 'human' },
      payload: { stage: 'TEMPLATE' satisfies Stage },
    },
    {
      id: eid('evt_010'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[3].id,
      type: 'JOB_CREATED',
      at: iso(minutesAgo(60 * 24 * 1)),
      actor: { kind: 'human' },
      payload: { title: jobs[3].title },
    },
    {
      id: eid('evt_011'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[3].id,
      type: 'DUE_SET',
      at: iso(minutesAgo(60 * 12)),
      actor: { kind: 'human' },
      payload: { dueBucket: 'BACKLOG' satisfies DueBucket },
    },
    {
      id: eid('evt_011b'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      jobId: jobs[3].id,
      type: 'STAGE_SET',
      at: iso(minutesAgo(60 * 11)),
      actor: { kind: 'human' },
      payload: { stage: 'QUOTE' satisfies Stage },
    },
  ];

  const inbox: InboxSubmission[] = [
    {
      id: sid('sub_001'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      receivedAt: iso(minutesAgo(50)),
      source: 'website_contact_form',
      fromName: 'Dana',
      fromEmail: 'dana@example.com',
      subject: 'Request quote: kitchen countertops',
      message: 'Need a quote for a kitchen countertop. Not sure on sink model yet. Can you advise what you need from me?',
      triageState: 'new',
      classification: 'quote_request',
    },
    {
      id: sid('sub_002'),
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      receivedAt: iso(minutesAgo(60 * 6)),
      source: 'website_contact_form',
      fromName: 'Sam',
      fromEmail: 'sam@example.com',
      subject: 'General question',
      message: 'Do you install on weekends?',
      triageState: 'in_review',
      classification: 'general_inquiry',
    },
  ];

  return { jobs, events, inbox };
}


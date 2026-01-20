import type { DueBucket, Event, Job, JobStatus, JobView, ProblemFlag, RiskLevel, Stage } from '../types';

const DEFAULT_DUE: DueBucket = 'BACKLOG';
const DEFAULT_STATUS: JobStatus = 'open';
const DEFAULT_STAGE: Stage = 'INTAKE';

export function projectJobView(job: Job, events: Event[], riskLevel: RiskLevel): JobView {
  let dueBucket: DueBucket = DEFAULT_DUE;
  let dueDate: string | undefined = undefined;
  let status: JobStatus = DEFAULT_STATUS;
  let stage: Stage = DEFAULT_STAGE;
  let problemFlags: ProblemFlag[] = [];
  let blocked = false;

  let lastEventAt = job.createdAt;

  for (const evt of events) {
    if (evt.at > lastEventAt) lastEventAt = evt.at;

    switch (evt.type) {
      case 'DUE_SET': {
        const b = evt.payload.dueBucket;
        if (b === 'TODAY' || b === 'THIS_WEEK' || b === 'NEXT_WEEK' || b === 'BACKLOG') dueBucket = b;
        const d = evt.payload.dueDate;
        if (typeof d === 'string' && d) dueDate = d;
        break;
      }
      case 'STAGE_SET': {
        const v = evt.payload.stage;
        if (
          v === 'INTAKE' ||
          v === 'QUOTE' ||
          v === 'TEMPLATE' ||
          v === 'CAD' ||
          v === 'CUT' ||
          v === 'CNC' ||
          v === 'POLISH' ||
          v === 'INSTALL' ||
          v === 'DONE'
        )
          stage = v;
        break;
      }
      case 'FLAGS_UPDATED': {
        const added = evt.payload.flagsAdded;
        const removed = evt.payload.flagsRemoved;
        const set = new Set(problemFlags);
        if (Array.isArray(added)) for (const f of added) set.add(f as ProblemFlag);
        if (Array.isArray(removed)) for (const f of removed) set.delete(f as ProblemFlag);
        problemFlags = [...set];
        break;
      }
      case 'BLOCKED_SET':
        blocked = true;
        break;
      case 'BLOCKED_CLEARED':
        blocked = false;
        break;
      default:
        break;
    }
  }

  // Lightweight derived status: DONE wins; blocked overrides; otherwise open/in_progress by stage.
  if (stage === 'DONE') status = 'done';
  else if (blocked) status = 'blocked';
  else if (stage === 'INTAKE' || stage === 'QUOTE') status = 'open';
  else status = 'in_progress';

  return {
    id: job.id,
    teamId: job.teamId,
    shopId: job.shopId,
    title: job.title,
    status,
    stage,
    dueBucket,
    dueDate,
    blocked,
    problemFlags,
    riskLevel,
    lastEventAt,
  };
}


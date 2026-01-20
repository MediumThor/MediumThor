## OpsHelm Context

### What OpsHelm is
OpsHelm is a lightweight **team job board** paired with an **append-only event log** that produces a derived view of job state. It also supports **problem flags** and **risk tracking**, plus **AI suggestions/questions** that help teams clarify next steps without silently changing anything.

### Non‑negotiables
- **Not ERP**: this is not a full operations suite; it should feel lighter than a whiteboard.
- **Multi-user, team workspace**: data is owned by a team/workspace, not by individuals.
- **Events are append-only**: all changes are recorded as events; “current job state” is always derived from the event stream.
- **AI never auto-mutates state**: AI can only propose actions and ask **binary questions** (yes/no or A/B) to reduce ambiguity; a human must apply changes.
- **Core screens**:
  - **Today** (focus view of what matters now)
  - **Update** (capture progress/status changes as events)
  - **Risks** (risk items + problem flags surfaced)
  - **Jobs** (browse/search + job details derived from events)
  - **Inbox Intake** (admin view of website contact form submissions)

### Assumptions
- **Machines are always up** (no offline-first constraints for MVP).
- **Due dates may be unknown** and should be expressible as buckets: **Today / This Week / Next Week / Backlog**.
- **Everyone can add/update jobs** (no role/permission modeling in MVP).


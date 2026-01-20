import { Badge, Button, Drawer, Group, SegmentedControl, Select, Stack, Text, TextInput } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useInbox, useLinkInboxToJob, useSetInboxTriage } from '../../../app/queries/useInbox';
import { useCreateJob, useJobViews } from '../../../app/queries/useJobs';
import { useAppStore } from '../../../app/store/useAppStore';
import type { DueBucket, InboxSubmission, Stage } from '../../../domain/types';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { LoadingState } from '../../../shared/components/States';
import { EmptyState, ListRow, PageHeader, Pill, Section, Surface } from '../../../shared/ui';

const DUE: { value: DueBucket; label: string }[] = [
  { value: 'TODAY', label: 'Today' },
  { value: 'THIS_WEEK', label: 'This Week' },
  { value: 'NEXT_WEEK', label: 'Next Week' },
  { value: 'BACKLOG', label: 'Backlog' },
];

type IntakeClass = 'quote' | 'general' | 'noise';

export function InboxRoute() {
  const scope = useAppStore((s) => s.scope);
  const [tab, setTab] = useState<InboxSubmission['triageState']>('new');
  const { data, isLoading } = useInbox(scope, tab);
  const setTriage = useSetInboxTriage(scope);
  const link = useLinkInboxToJob(scope);
  const createJob = useCreateJob(scope);
  const { data: jobs } = useJobViews(scope);
  const navigate = useNavigate();

  const [detailOpened, detail] = useDisclosure(false);
  const [active, setActive] = useState<InboxSubmission | null>(null);

  const jobOptions = useMemo(() => (jobs ?? []).map((j) => ({ value: j.id, label: j.title })), [jobs]);

  const [classify, setClassify] = useState<IntakeClass>('quote');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDue, setDraftDue] = useState<DueBucket>('THIS_WEEK');
  const [attachJobId, setAttachJobId] = useState<string | null>(null);

  const [confirmOpened, setConfirmOpened] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmDesc, setConfirmDesc] = useState<string | undefined>();
  const [confirmAction, setConfirmAction] = useState<null | (() => Promise<void>)>(null);

  const openConfirm = (title: string, description: string | undefined, action: () => Promise<void>) => {
    setConfirmTitle(title);
    setConfirmDesc(description);
    setConfirmAction(() => action);
    setConfirmOpened(true);
  };

  if (isLoading) return <LoadingState label="Loading inbox…" />;
  if (!data || data.length === 0) return <EmptyState title="Inbox is empty" description="Seed submissions will appear here." />;

  return (
    <Stack gap="md">
      <PageHeader
        title="Inbox"
        subtitle="Triage contact form submissions into draft jobs (local-only)."
        right={<Pill variant="light">{data.length}</Pill>}
      />

      <Surface>
        <SegmentedControl
          fullWidth
          value={tab}
          onChange={(v) => setTab(v as InboxSubmission['triageState'])}
          data={[
            { value: 'new', label: 'New' },
            { value: 'in_review', label: 'In review' },
            { value: 'done', label: 'Done' },
            { value: 'ignored', label: 'Ignored' },
          ]}
        />
      </Surface>

      <Stack gap="sm">
        {data.map((s) => (
          <ListRow
            key={s.id}
            title={s.subject || '(No subject)'}
            subtitle={`${s.fromName ? `${s.fromName} • ` : ''}${s.fromEmail || ''}`.trim() || '—'}
            meta={new Date(s.receivedAt).toLocaleString()}
            onClick={() => {
              setActive(s);
              setDraftTitle(s.subject || 'New job from inbox');
              setAttachJobId(null);
              setClassify('quote');
              detail.open();
            }}
            right={<Badge variant="light">{s.triageState.replace('_', ' ')}</Badge>}
          />
        ))}
      </Stack>

      <Drawer opened={detailOpened} onClose={detail.close} title="Inbox item" position="right" size="md">
        {active ? (
          <Stack>
            <Text fw={700}>{active.subject || '(No subject)'}</Text>
            <Text size="sm" c="dimmed">
              {new Date(active.receivedAt).toLocaleString()}
            </Text>
            <Surface>
              <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                {active.message}
              </Text>
            </Surface>

            <Select
              label="Classify"
              value={classify}
              onChange={(v) => setClassify((v as IntakeClass) ?? 'quote')}
              data={[
                { value: 'quote', label: 'Quote' },
                { value: 'general', label: 'General' },
                { value: 'noise', label: 'Noise' },
              ]}
            />

            {classify === 'quote' ? (
              <Surface>
                <Section title="Create draft job" description="Creates a job + events + link (append-only).">
                  <Stack>
                    <TextInput label="Draft title" value={draftTitle} onChange={(e) => setDraftTitle(e.currentTarget.value)} />
                    <Select label="Due bucket" value={draftDue} onChange={(v) => setDraftDue((v as DueBucket) ?? 'THIS_WEEK')} data={DUE} />
                    <Button
                      disabled={!draftTitle.trim() || createJob.isPending}
                      onClick={() =>
                        openConfirm('Create draft job?', 'This will append job_created + stage_set + due_set, then link the inbox item.', async () => {
                          const job = await createJob.mutateAsync({ title: draftTitle.trim(), stage: 'QUOTE' satisfies Stage, dueBucket: draftDue });
                          await link.mutateAsync({ submissionId: active.id, jobId: job.id });
                          notifications.show({ message: 'Draft job created and linked.', color: 'green' });
                          detail.close();
                          navigate(`/jobs/${job.id}`);
                        })
                      }
                    >
                      Create
                    </Button>
                  </Stack>
                </Section>
              </Surface>
            ) : null}

            <Surface>
              <Section title="Attach to existing job" description="Appends an inbox_linked event and marks done (local triage).">
                <Stack>
                <Select
                  label="Job"
                  placeholder="Select job"
                  searchable
                  data={jobOptions}
                  value={attachJobId}
                  onChange={(v) => setAttachJobId(v ?? null)}
                  comboboxProps={{ withinPortal: false }}
                />
                <Button
                  variant="default"
                  disabled={!attachJobId || link.isPending}
                  onClick={() =>
                    openConfirm('Attach submission?', 'This will append an inbox_linked event to the job and mark the inbox item done (local).', async () => {
                      await link.mutateAsync({ submissionId: active.id, jobId: attachJobId! });
                      notifications.show({ message: 'Submission linked.', color: 'green' });
                      detail.close();
                    })
                  }
                >
                  Attach
                </Button>
                </Stack>
              </Section>
            </Surface>

            <Group grow>
              <Button
                size="md"
                variant="default"
                onClick={() =>
                  openConfirm('Mark in review?', undefined, async () => {
                    await setTriage.mutateAsync({ submissionId: active.id, triageState: 'in_review' });
                    notifications.show({ message: 'Marked in review.', color: 'blue' });
                    detail.close();
                  })
                }
              >
                In review
              </Button>
              <Button
                size="md"
                variant="default"
                color="gray"
                onClick={() =>
                  openConfirm('Ignore submission?', 'Marks ignored (local-only triage state).', async () => {
                    await setTriage.mutateAsync({ submissionId: active.id, triageState: 'ignored' });
                    notifications.show({ message: 'Marked ignored.', color: 'gray' });
                    detail.close();
                  })
                }
              >
                Ignore
              </Button>
              <Button
                size="md"
                color="green"
                onClick={() =>
                  openConfirm('Mark done?', undefined, async () => {
                    await setTriage.mutateAsync({ submissionId: active.id, triageState: 'done' });
                    notifications.show({ message: 'Marked done.', color: 'green' });
                    detail.close();
                  })
                }
              >
                Done
              </Button>
            </Group>
          </Stack>
        ) : null}
      </Drawer>

      <ConfirmDialog
        opened={confirmOpened}
        title={confirmTitle}
        description={confirmDesc}
        confirmLabel="Confirm"
        onCancel={() => setConfirmOpened(false)}
        onConfirm={async () => {
          if (!confirmAction) return;
          setConfirmOpened(false);
          await confirmAction();
        }}
      />
    </Stack>
  );
}


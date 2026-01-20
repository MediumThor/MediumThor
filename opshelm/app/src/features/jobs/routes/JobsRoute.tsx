import { Button, Drawer, Group, SegmentedControl, Select, Stack, TextInput } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconPlus, IconSearch } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useCreateJob, useJobViews } from '../../../app/queries/useJobs';
import { useAppStore } from '../../../app/store/useAppStore';
import type { DueBucket, Stage } from '../../../domain/types';
import { ErrorState } from '../../../shared/components/States';
import { EmptyState, ListRow, PageHeader, Pill, SkeletonList, Surface } from '../../../shared/ui';

const DUE_OPTIONS: { value: DueBucket; label: string }[] = [
  { value: 'TODAY', label: 'Today' },
  { value: 'THIS_WEEK', label: 'This Week' },
  { value: 'NEXT_WEEK', label: 'Next Week' },
  { value: 'BACKLOG', label: 'Backlog' },
];

const STAGE_OPTIONS: { value: Stage; label: string }[] = [
  { value: 'INTAKE', label: 'Intake' },
  { value: 'QUOTE', label: 'Quote' },
  { value: 'TEMPLATE', label: 'Template' },
  { value: 'CAD', label: 'CAD' },
  { value: 'CUT', label: 'Cut' },
  { value: 'CNC', label: 'CNC' },
  { value: 'POLISH', label: 'Polish' },
  { value: 'INSTALL', label: 'Install' },
  { value: 'DONE', label: 'Done' },
];

export function JobsRoute() {
  const scope = useAppStore((s) => s.scope);
  const { data, isLoading, error } = useJobViews(scope);
  const createJob = useCreateJob(scope);
  const navigate = useNavigate();

  const [q, setQ] = useState('');
  const [due, setDue] = useState<'all' | DueBucket>('all');

  const [drawerOpened, drawer] = useDisclosure(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDue, setNewDue] = useState<DueBucket>('BACKLOG');
  const [newStage, setNewStage] = useState<Stage>('INTAKE');

  const filtered = useMemo(() => {
    const list = data ?? [];
    return list
      .filter((j) => (due === 'all' ? true : j.dueBucket === due))
      .filter((j) => (q.trim() ? j.title.toLowerCase().includes(q.trim().toLowerCase()) : true));
  }, [data, q, due]);

  if (isLoading) return <SkeletonList count={6} />;

  return (
    <Stack gap="md">
      <PageHeader
        title="Jobs"
        subtitle="Browse derived job state; details show the append-only event timeline."
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={drawer.open}>
            New job
          </Button>
        }
      />

      {error ? <ErrorState title="Failed to load jobs" description={error instanceof Error ? error.message : 'Unknown error'} /> : null}

      <Surface>
        <Group justify="space-between" align="flex-end" wrap="wrap">
          <TextInput
            label="Search"
            leftSection={<IconSearch size={16} />}
            value={q}
            onChange={(e) => setQ(e.currentTarget.value)}
            placeholder="Title…"
            styles={{ root: { minWidth: 260, flex: 1 } }}
          />
          <SegmentedControl
            value={due}
            onChange={(v) => setDue((v as any) ?? 'all')}
            data={[
              { value: 'all', label: 'All' },
              { value: 'TODAY', label: 'Today' },
              { value: 'THIS_WEEK', label: 'This Week' },
              { value: 'NEXT_WEEK', label: 'Next Week' },
              { value: 'BACKLOG', label: 'Backlog' },
            ]}
          />
        </Group>
      </Surface>

      {data && data.length === 0 ? (
        <EmptyState title="No jobs" description="Create one to start an event trail." />
      ) : (
        <Stack gap="sm">
          {filtered.map((j) => (
            <ListRow
              key={j.id}
              title={j.title}
              subtitle={`Stage ${j.stage} • Last ${new Date(j.lastEventAt).toLocaleString()}`}
              onClick={() => navigate(`/jobs/${j.id}`)}
              right={
                <>
                  <Pill variant="light">{j.dueBucket.replace('_', ' ')}</Pill>
                  {j.riskLevel !== 'LOW' ? (
                    <Pill color={j.riskLevel === 'HIGH' ? 'red' : 'orange'} variant="filled">
                      {j.riskLevel}
                    </Pill>
                  ) : null}
                  {j.problemFlags.length > 0 ? (
                    <Pill color="yellow" variant="filled">
                      {j.problemFlags.length} flags
                    </Pill>
                  ) : null}
                  <Pill variant="light">{j.status.replace('_', ' ')}</Pill>
                </>
              }
            />
          ))}
        </Stack>
      )}

      <Drawer opened={drawerOpened} onClose={drawer.close} title="New job" position="right" size="md">
        <Stack>
          <TextInput label="Title" value={newTitle} onChange={(e) => setNewTitle(e.currentTarget.value)} placeholder="Short and specific" />
          <Select label="Stage" value={newStage} onChange={(v) => setNewStage((v as Stage) ?? 'INTAKE')} data={STAGE_OPTIONS} />
          <Select label="Due bucket" value={newDue} onChange={(v) => setNewDue((v as DueBucket) ?? 'BACKLOG')} data={DUE_OPTIONS} />
          <Button
            disabled={!newTitle.trim() || createJob.isPending}
            onClick={async () => {
              const job = await createJob.mutateAsync({ title: newTitle.trim(), stage: newStage, dueBucket: newDue });
              notifications.show({ message: 'Job created (events appended).', color: 'green' });
              setNewTitle('');
              setNewDue('BACKLOG');
              setNewStage('INTAKE');
              drawer.close();
              navigate(`/jobs/${job.id}`);
            }}
          >
            Create job
          </Button>
        </Stack>
      </Drawer>
    </Stack>
  );
}


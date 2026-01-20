import { Badge, Button, Group, MultiSelect, SegmentedControl, Select, Stack, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { useAppendEvent, useCreateJob, useJobViews } from '../../../app/queries/useJobs';
import { useAppStore } from '../../../app/store/useAppStore';
import type { DueBucket, JobView, ProblemFlag, Stage } from '../../../domain/types';
import { LoadingState } from '../../../shared/components/States';
import { EmptyState, PageHeader, Surface } from '../../../shared/ui';

const DUE_OPTIONS: { value: DueBucket; label: string }[] = [
  { value: 'TODAY', label: 'Today' },
  { value: 'THIS_WEEK', label: 'This Week' },
  { value: 'NEXT_WEEK', label: 'Next Week' },
  { value: 'BACKLOG', label: 'Backlog' },
];

const FLAG_OPTIONS: { value: ProblemFlag; label: string }[] = [
  { value: 'SCOPE_UNCLEAR_FROM_INTAKE', label: 'Scope unclear' },
  { value: 'MISSING_SINK', label: 'Missing sink' },
  { value: 'FAUCET_HOLE_COUNT_UNKNOWN', label: 'Faucet holes unknown' },
  { value: 'EDGE_PROFILE_UNCONFIRMED', label: 'Edge profile unconfirmed' },
  { value: 'SEAM_LOCATION_UNAPPROVED', label: 'Seam not approved' },
  { value: 'SLAB_NOT_ALLOCATED', label: 'Slab not allocated' },
  { value: 'INSTALL_ACCESS_UNCONFIRMED', label: 'Install access unconfirmed' },
  { value: 'OTHER_NEEDS_REVIEW', label: 'Other (needs review)' },
];

export function UpdateRoute() {
  const scope = useAppStore((s) => s.scope);
  const draft = useAppStore((s) => s.updateDraft);
  const setDraft = useAppStore((s) => s.setUpdateDraft);
  const resetDraft = useAppStore((s) => s.resetUpdateDraft);

  const [params] = useSearchParams();
  const preselectJobId = params.get('jobId');
  const navigate = useNavigate();

  const { data: jobViews, isLoading } = useJobViews(scope);

  // Preselect if launched from a job (StrictMode-safe: avoid state updates during render).
  useEffect(() => {
    if (!preselectJobId) return;
    if (draft.jobId === preselectJobId) return;
    setDraft({ jobId: preselectJobId });
  }, [draft.jobId, preselectJobId, setDraft]);

  const selected: JobView | undefined = useMemo(
    () => (jobViews ?? []).find((j) => j.id === draft.jobId) ?? undefined,
    [jobViews, draft.jobId],
  );

  const append = useAppendEvent(scope, draft.jobId ?? '');
  const createJob = useCreateJob(scope);

  const jobOptions = useMemo(
    () =>
      (jobViews ?? []).map((j) => ({
        value: j.id,
        label: j.title,
      })),
    [jobViews],
  );

  if (isLoading) return <LoadingState label="Loading update form…" />;
  if (!jobViews) return <EmptyState title="No data" description="Seed data missing." />;

  const canSubmit = Boolean(draft.jobId) || draft.note.trim().length > 0;

  const submit = async () => {
    // Fast path: if no job selected, create one from the note/title.
    let jobId = draft.jobId;
    if (!jobId) {
      const title = draft.note.trim() || 'New job';
      const job = await createJob.mutateAsync({
        title,
        stage: 'INTAKE' satisfies Stage,
        dueBucket: (draft.dueBucket ?? 'BACKLOG') satisfies DueBucket,
      });
      jobId = job.id;
      setDraft({ jobId });
    }

    // Append-only: each change is an event.
    if (draft.dueBucket) {
      await append.mutateAsync({ type: 'DUE_SET', payload: { dueBucket: draft.dueBucket } });
    }

    if (draft.problemFlags.length > 0) {
      await append.mutateAsync({ type: 'FLAGS_UPDATED', payload: { flagsAdded: draft.problemFlags, flagsRemoved: [] } });
    }

    if (draft.updateType === 'blocked') {
      await append.mutateAsync({ type: 'BLOCKED_SET', payload: { reason: 'Blocked (from Update)', flags: draft.problemFlags } });
    }
    if (draft.updateType === 'unblocked') {
      await append.mutateAsync({ type: 'BLOCKED_CLEARED', payload: { note: 'Unblocked (from Update)' } });
    }

    if (draft.note.trim()) {
      await append.mutateAsync({ type: 'NOTE_ADDED', payload: { text: draft.note.trim() } });
    }

    notifications.show({ message: 'Update logged (append-only).', color: 'green' });
    resetDraft();
    navigate(`/jobs/${jobId}`);
  };

  return (
    <Stack gap="md">
      <PageHeader
        title="Update"
        subtitle="Append an event — no editing history."
        right={
          selected ? (
            <Badge variant="light">
              {selected.stage.toUpperCase()} • {selected.status.replace('_', ' ')}
            </Badge>
          ) : (
            <Badge variant="light">No job selected</Badge>
          )
        }
      />

      <Surface>
        <Stack gap="sm">
          <Select
            label="Job"
            placeholder="Pick a job (or leave blank to create from note)"
            searchable
            data={jobOptions}
            value={draft.jobId}
            onChange={(v) => setDraft({ jobId: v ?? null })}
            size="md"
            comboboxProps={{ withinPortal: false }}
          />

          <SegmentedControl
            fullWidth
            value={draft.updateType}
            onChange={(v) => setDraft({ updateType: v as typeof draft.updateType })}
            data={[
              { value: 'progress', label: 'Progress' },
              { value: 'blocked', label: 'Blocked' },
              { value: 'unblocked', label: 'Unblocked' },
              { value: 'note', label: 'Note' },
            ]}
          />

          <MultiSelect
            label="Problem flags (real failure modes only)"
            placeholder="Select flags"
            data={FLAG_OPTIONS}
            value={draft.problemFlags}
            onChange={(v) => setDraft({ problemFlags: v as ProblemFlag[] })}
            size="md"
            clearable
          />

          <Select
            label="Due bucket"
            placeholder="Optional"
            data={DUE_OPTIONS.map((d) => ({ value: d.value, label: d.label }))}
            value={draft.dueBucket ?? undefined}
            onChange={(v) => setDraft({ dueBucket: (v as DueBucket) ?? null })}
            size="md"
          />

          <TextInput
            label="Note"
            placeholder="What changed? (keep it short)"
            value={draft.note}
            onChange={(e) => setDraft({ note: e.currentTarget.value })}
            size="md"
          />
        </Stack>
      </Surface>

      <Group justify="space-between">
        <Button variant="default" size="md" onClick={() => resetDraft()}>
          Reset
        </Button>
        <Button size="md" disabled={!canSubmit || append.isPending || createJob.isPending} onClick={submit}>
          Add update
        </Button>
      </Group>
    </Stack>
  );
}


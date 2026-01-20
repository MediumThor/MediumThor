import { Button, Divider, Drawer, Group, Select, Stack, Text } from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconArrowRight, IconFlag3, IconPlus } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { useAppendEvent, useJobDetail } from '../../../app/queries/useJobs';
import { useLinkSop, useSopsForLink, useSopsList } from '../../../app/queries/useSops';
import { useAppStore } from '../../../app/store/useAppStore';
import type { AISuggestion, EventType, ProblemFlag, SopLinkType, Stage } from '../../../domain/types';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { EmptyState, LoadingState } from '../../../shared/components/States';
import { EventTimeline, PageHeader, Pill, ProposalCard, Section, Surface } from '../../../shared/ui';

const STAGES: Stage[] = ['INTAKE', 'QUOTE', 'TEMPLATE', 'CAD', 'CUT', 'CNC', 'POLISH', 'INSTALL', 'DONE'];
const FLAGS: ProblemFlag[] = [
  'SCOPE_UNCLEAR_FROM_INTAKE',
  'MISSING_SINK',
  'FAUCET_HOLE_COUNT_UNKNOWN',
  'EDGE_PROFILE_UNCONFIRMED',
  'SEAM_LOCATION_UNAPPROVED',
  'BACKSPLASH_HEIGHT_UNKNOWN',
  'APPLIANCE_SPECS_MISSING',
  'TEMPLATE_NOT_COMPLETE',
  'SLAB_NOT_ALLOCATED',
  'INSTALL_ACCESS_UNCONFIRMED',
  'OTHER_NEEDS_REVIEW',
];

export function JobDetailRoute() {
  const { jobId } = useParams();
  const scope = useAppStore((s) => s.scope);
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 900px)');

  const id = jobId ?? '';
  const { data, isLoading, error } = useJobDetail(scope, id);
  const append = useAppendEvent(scope, id);
  const linkSop = useLinkSop(scope);
  const relevantSops = useSopsForLink(scope, { stage: data?.jobView.stage, flags: data?.jobView.problemFlags, jobId: data?.job.id });
  const sopPicker = useSopsList(scope, { status: 'ACTIVE' });
  const sopPickerOptions = useMemo(
    () => (sopPicker.data ?? []).map((s) => ({ value: s.id, label: s.title })),
    [sopPicker.data],
  );

  const [flagDrawerOpened, flagDrawer] = useDisclosure(false);
  const [linkDrawerOpened, linkDrawer] = useDisclosure(false);
  const [linkTarget, setLinkTarget] = useState<{ linkType: SopLinkType; linkKey: string } | null>(null);
  const [linkSopId, setLinkSopId] = useState<string>('');

  const [confirmOpened, setConfirmOpened] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmDesc, setConfirmDesc] = useState<string | undefined>(undefined);
  const [confirmAction, setConfirmAction] = useState<null | (() => Promise<void>)>(null);

  const openConfirm = (title: string, description: string | undefined, action: () => Promise<void>) => {
    setConfirmTitle(title);
    setConfirmDesc(description);
    setConfirmAction(() => action);
    setConfirmOpened(true);
  };

  const derived = data?.jobView;

  const nextStage = useMemo(() => {
    if (!derived) return null;
    const idx = STAGES.indexOf(derived.stage);
    if (idx < 0 || idx >= STAGES.length - 1) return null;
    return STAGES[idx + 1];
  }, [derived]);

  const applyAi = (sug: AISuggestion, choice?: string) => {
    openConfirm(
      sug.kind === 'binary_question' ? 'Apply AI choice?' : 'Apply AI proposal?',
      sug.proposedEvent
        ? 'This will append the proposed event, then record the AI confirmation.'
        : 'This will append an AI confirmation record event (no direct mutation).',
      async () => {
        const proposed = sug.proposedEvent;
        if (sug.kind === 'binary_question' && choice) {
          const questionId = String((proposed?.payload as any)?.questionId ?? sug.id);
          await append.mutateAsync({
            type: 'BINARY_QUESTION_ANSWERED',
            payload: { questionId, stage: derived?.stage ?? 'INTAKE', answer: choice },
          });
        }
        if (proposed && proposed.type !== 'AI_SUGGESTION_RECORDED') {
          await append.mutateAsync({ type: proposed.type as EventType, payload: proposed.payload });
        }
        await append.mutateAsync({
          type: 'AI_SUGGESTION_RECORDED',
          payload: { suggestionId: sug.id, text: sug.text, choice },
        });
        notifications.show({ message: 'AI action recorded (append-only).', color: 'green' });
      },
    );
  };

  const main = (() => {
    if (isLoading) return <LoadingState label="Loading job…" />;
    if (error) return <Text c="red">Failed to load job.</Text>;
    if (!data) return <EmptyState title="Job not found" />;

    return (
      <Stack gap="md">
        <PageHeader
          title={data.job.title}
          subtitle="Derived state + append-only event trail"
          actions={
            <Button onClick={() => navigate(`/update?jobId=${data.job.id}`)} leftSection={<IconPlus size={16} />}>
              Add update
            </Button>
          }
        />

        <Surface>
          <Section title="Overview" description="Current derived state (no direct edits)">
            <Group gap="xs" wrap="wrap">
              <Pill variant="light">Stage: {data.jobView.stage}</Pill>
              <Pill variant="light">Due: {data.jobView.dueBucket.replace('_', ' ')}</Pill>
              <Pill variant="light">Status: {data.jobView.status.replace('_', ' ')}</Pill>
              {data.jobView.riskLevel !== 'LOW' ? (
                <Pill color={data.jobView.riskLevel === 'HIGH' ? 'red' : 'orange'} variant="filled">
                  {data.jobView.riskLevel} risk
                </Pill>
              ) : null}
              {data.jobView.problemFlags.length > 0 ? (
                <Pill color="yellow" variant="filled">
                  {data.jobView.problemFlags.length} flags
                </Pill>
              ) : null}
            </Group>
          </Section>
        </Surface>

        <Surface>
          <Section
            title="Issues"
            description="Flags are real failure modes (append-only)."
            action={
              <Button variant="default" leftSection={<IconFlag3 size={16} />} onClick={flagDrawer.open}>
                Flag problem
              </Button>
            }
          >
            {data.jobView.problemFlags.length ? (
              <Group gap="xs" wrap="wrap">
                {data.jobView.problemFlags.map((f) => (
                  <Pill key={f} color="yellow" variant="filled">
                    {f.replaceAll('_', ' ')}
                  </Pill>
                ))}
              </Group>
            ) : (
              <Text size="sm" c="dimmed">
                No flags.
              </Text>
            )}

            {nextStage ? (
              <>
                <Divider my="md" opacity={0.4} />
                <Button
                  leftSection={<IconArrowRight size={16} />}
                  onClick={() =>
                    openConfirm('Advance stage?', `Append an event to set stage → ${nextStage.toUpperCase()}.`, async () => {
                      await append.mutateAsync({ type: 'STAGE_SET', payload: { stage: nextStage } });
                      notifications.show({ message: 'Stage advanced (event appended).', color: 'green' });
                    })
                  }
                >
                  Advance to {nextStage.toUpperCase()}
                </Button>
              </>
            ) : null}
          </Section>
        </Surface>

        <Surface>
          <Section title="Proposals" description="Advisory only — always confirm before applying.">
            <Stack gap="sm">
              {data.aiSuggestions.map((sug) => (
                <ProposalCard
                  key={sug.id}
                  suggestion={sug}
                  why={sug.proposedEvent ? `Would append ${sug.proposedEvent.type}.` : 'Records an AI confirmation event only.'}
                  onConfirm={(choice) => applyAi(sug, choice)}
                />
              ))}
            </Stack>
          </Section>
        </Surface>

        <Surface>
          <Section
            title="SOP references"
            description="Linked to this job’s stage/flags (effective view is shop-specific)."
            action={
              <Button
                variant="default"
                onClick={() => {
                  setLinkTarget({ linkType: 'STAGE', linkKey: data.jobView.stage });
                  setLinkSopId('');
                  linkDrawer.open();
                }}
              >
                Link SOP to stage
              </Button>
            }
          >
            <Stack gap="sm">
              {relevantSops.isLoading ? (
                <Text size="sm" c="dimmed">
                  Loading SOPs…
                </Text>
              ) : relevantSops.data && relevantSops.data.length > 0 ? (
                relevantSops.data.map((s) => (
                  <Group key={s.id} justify="space-between" align="flex-start" wrap="nowrap">
                    <div style={{ minWidth: 0 }}>
                      <Text fw={750} lineClamp={1} style={{ letterSpacing: '-0.01em' }}>
                        {s.title}
                      </Text>
                      <Text size="sm" c="dimmed">
                        {s.area} • {s.status}
                      </Text>
                    </div>
                    <Button size="sm" variant="default" onClick={() => navigate('/sops')}>
                      Open
                    </Button>
                  </Group>
                ))
              ) : (
                <Text size="sm" c="dimmed">
                  None linked yet.
                </Text>
              )}

              {data.jobView.problemFlags.length > 0 ? (
                <>
                  <Divider my="sm" opacity={0.4} />
                  <Group gap="xs" wrap="wrap">
                    {data.jobView.problemFlags.slice(0, 3).map((f) => (
                      <Button
                        key={f}
                        size="sm"
                        variant="default"
                        onClick={() => {
                          setLinkTarget({ linkType: 'PROBLEM_FLAG', linkKey: f });
                          setLinkSopId('');
                          linkDrawer.open();
                        }}
                      >
                        Link SOP to {f.replaceAll('_', ' ')}
                      </Button>
                    ))}
                  </Group>
                </>
              ) : null}
            </Stack>
          </Section>
        </Surface>

        <Surface>
          <Section title="Timeline" description="Append-only audit trail (newest first)">
            <EventTimeline events={data.events} />
          </Section>
        </Surface>

      <Drawer opened={flagDrawerOpened} onClose={flagDrawer.close} title="Flag problem" position="bottom" size="lg">
        <Stack>
          <Text size="sm" c="dimmed">
            Flags are only real failure modes. This appends a `FLAGS_UPDATED` event.
          </Text>
          <Group>
            {FLAGS.map((f) => (
              <Button
                key={f}
                size="md"
                variant={data.jobView.problemFlags.includes(f) ? 'filled' : 'default'}
                onClick={() => {
                  const set = new Set(data.jobView.problemFlags);
                  if (set.has(f)) set.delete(f);
                  else set.add(f);
                  openConfirm('Update flags?', 'Append-only: this records the new flag set as an event.', async () => {
                    const next = [...set];
                    const added = next.filter((x) => !data.jobView.problemFlags.includes(x));
                    const removed = data.jobView.problemFlags.filter((x) => !set.has(x));
                    await append.mutateAsync({ type: 'FLAGS_UPDATED', payload: { flagsAdded: added, flagsRemoved: removed } });
                    notifications.show({ message: 'Flags updated (event appended).', color: 'green' });
                    flagDrawer.close();
                  });
                }}
              >
                {f.replace('_', ' ')}
              </Button>
            ))}
          </Group>
        </Stack>
      </Drawer>

      <Drawer opened={linkDrawerOpened} onClose={linkDrawer.close} title="Link SOP" position="right" size={isDesktop ? 'md' : 'lg'}>
        <Stack>
          <Text size="sm" c="dimmed">
            Creates a shop-specific SopLink (append-only).
          </Text>
          <Text size="sm">
            Target: {linkTarget ? `${linkTarget.linkType} • ${linkTarget.linkKey}` : '—'}
          </Text>
          <Select
            label="SOP"
            placeholder={sopPicker.isLoading ? 'Loading SOPs…' : 'Search SOPs…'}
            searchable
            data={sopPickerOptions}
            value={linkSopId}
            onChange={(v) => setLinkSopId(v ?? '')}
            comboboxProps={{ withinPortal: false }}
            nothingFoundMessage="No SOPs"
          />
          <Button
            size="md"
            disabled={!linkTarget || !linkSopId.trim() || linkSop.isPending}
            onClick={() =>
              openConfirm('Create link?', 'This makes the SOP discoverable from this job stage/flag.', async () => {
                await linkSop.mutateAsync({
                  canonicalSopId: linkSopId.trim(),
                  linkType: linkTarget!.linkType,
                  linkKey: linkTarget!.linkKey,
                });
                notifications.show({ message: 'SOP linked.', color: 'green' });
                linkDrawer.close();
              })
            }
          >
            Create link
          </Button>
        </Stack>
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
  })();

  if (isDesktop) return main;
  return (
    <Drawer opened onClose={() => navigate(-1)} title={data?.job.title ?? 'Job'} position="right" size="md">
      {main}
    </Drawer>
  );
}


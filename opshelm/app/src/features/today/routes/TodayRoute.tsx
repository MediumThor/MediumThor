import { Badge, Button, Divider, Group, SimpleGrid, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconChecklist, IconPlus } from '@tabler/icons-react';
import { useMediaQuery } from '@mantine/hooks';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useJobDetail, useJobViews } from '../../../app/queries/useJobs';
import { useAppStore } from '../../../app/store/useAppStore';
import type { DueBucket, JobView } from '../../../domain/types';
import { EmptyState, EventTimeline, ListRow, PageHeader, Pill, Section, SkeletonList, Surface } from '../../../shared/ui';

const BUCKETS: { key: DueBucket; label: string }[] = [
  { key: 'TODAY', label: 'Today' },
  { key: 'THIS_WEEK', label: 'This Week' },
  { key: 'NEXT_WEEK', label: 'Next Week' },
  { key: 'BACKLOG', label: 'Backlog' },
];

function statusColor(status: JobView['status']): string {
  switch (status) {
    case 'blocked':
      return 'red';
    case 'in_progress':
      return 'blue';
    case 'done':
      return 'green';
    case 'open':
    default:
      return 'gray';
  }
}

function whyRankedHere(j: JobView): string {
  const parts: string[] = [];
  parts.push(`Due ${j.dueBucket.replace('_', ' ').toLowerCase()}`);
  parts.push(`Stage ${j.stage}`);
  if (j.riskLevel !== 'LOW') parts.push(`${j.riskLevel.toLowerCase()} risk`);
  if (j.blocked && (j.dueBucket === 'TODAY' || j.dueBucket === 'THIS_WEEK')) parts.push('blocked (due soon)');
  return parts.join(' • ');
}

export function TodayRoute() {
  const scope = useAppStore((s) => s.scope);
  const activeShopId = useAppStore((s) => s.activeShopId);
  const activeRole = useAppStore((s) => s.getActiveRole());
  const { data, isLoading, error } = useJobViews(scope);
  const navigate = useNavigate();
  const isWide = useMediaQuery('(min-width: 900px)');

  const [showGettingStarted, setShowGettingStarted] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const shopKey = activeShopId ?? scope.shopId;
    const k = `opshelm_gettingStartedDismissed__${shopKey}`;
    try {
      const dismissed = localStorage.getItem(k) === '1';
      setShowGettingStarted(!dismissed);
    } catch {
      setShowGettingStarted(true);
    }
  }, [activeShopId, scope.shopId]);

  // Default to the top-ranked item once data arrives.
  useEffect(() => {
    if (!data || data.length === 0) return;
    setSelectedId((prev) => prev ?? data[0]!.id);
  }, [data]);

  const byBucket = useMemo(() => {
    const map = new Map<DueBucket, JobView[]>();
    for (const b of BUCKETS) map.set(b.key, []);
    for (const j of data ?? []) map.get(j.dueBucket)?.push(j);
    return map;
  }, [data]);

  const detailId = selectedId ?? data?.[0]?.id ?? '';
  const detail = useJobDetail(scope, isWide ? detailId : '');

  if (isLoading) return <SkeletonList count={5} />;
  if (error) return <Text c="red">Failed to load jobs.</Text>;
  if (!data || data.length === 0)
    return <EmptyState title="No jobs yet" description="Create one from Jobs or triage one from Inbox." icon={<IconChecklist size={22} />} />;

  return (
    <Stack gap="md">
      {showGettingStarted ? (
        <Surface>
          <Group justify="space-between" align="flex-start" wrap="wrap">
            <div style={{ minWidth: 0 }}>
              <Text fw={800} style={{ letterSpacing: '-0.01em' }}>
                Getting started
              </Text>
              <Text size="sm" c="dimmed">
                OpsHelm stays lightweight by logging changes as <Text span fw={600}>append-only events</Text>. No silent edits.
              </Text>
              <Divider my="sm" opacity={0.4} />
              <Text size="sm">- Use <Text span fw={700}>Update</Text> to log progress/blocks (creates an event)</Text>
              <Text size="sm">- Use <Text span fw={700}>Today</Text> to focus what matters now (derived)</Text>
              {activeRole === 'Owner' || activeRole === 'Lead' ? (
                <Text size="sm">- Invite teammates from <Text span fw={700}>Members</Text></Text>
              ) : null}
              <Group mt="sm" gap="xs" wrap="wrap">
                <Button leftSection={<IconPlus size={16} />} onClick={() => navigate('/update')}>
                  Log an update
                </Button>
                {activeRole === 'Owner' || activeRole === 'Lead' ? (
                  <Button variant="default" onClick={() => navigate('/admin/members')}>
                    Invite teammates
                  </Button>
                ) : null}
                <Button variant="default" onClick={() => navigate('/onboarding')}>
                  Switch shop
                </Button>
              </Group>
            </div>
            <Button
              variant="subtle"
              color="gray"
              onClick={() => {
                const shopKey = activeShopId ?? scope.shopId;
                const k = `opshelm_gettingStartedDismissed__${shopKey}`;
                try {
                  localStorage.setItem(k, '1');
                } catch {
                  // ignore
                }
                setShowGettingStarted(false);
              }}
            >
              Dismiss
            </Button>
          </Group>
        </Surface>
      ) : null}

      <PageHeader
        title="Today"
        subtitle="Ranked focus list (derived from append-only events)."
        actions={
          <Button
            leftSection={<IconPlus size={16} />}
            onClick={() => {
              notifications.show({ message: 'Log an update (append-only).', color: 'blue' });
              navigate('/update');
            }}
          >
            Log update
          </Button>
        }
      />

      {isWide ? (
        <SimpleGrid cols={2} spacing="md">
          <Stack gap="md">
          {BUCKETS.map((b) => {
            const jobs = byBucket.get(b.key) ?? [];
            return (
              <Surface key={b.key}>
                <Group justify="space-between" mb="xs">
                  <Text fw={800} style={{ letterSpacing: '-0.01em' }}>
                    {b.label}
                  </Text>
                  <Pill variant="light">{jobs.length}</Pill>
                </Group>
                {jobs.length === 0 ? (
                  <Text size="sm" c="dimmed">
                    Nothing here.
                  </Text>
                ) : (
                  <Stack gap="sm">
                    {jobs.slice(0, 6).map((j) => (
                      <ListRow
                        key={j.id}
                        title={j.title}
                        subtitle={`Stage ${j.stage} • Last ${new Date(j.lastEventAt).toLocaleString()}`}
                        meta={`Why ranked here: ${whyRankedHere(j)}`}
                        selected={selectedId === j.id}
                        onClick={() => {
                          setSelectedId(j.id);
                        }}
                        right={
                          <>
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
                            <Badge color={statusColor(j.status)} variant="light">
                              {j.status.replace('_', ' ')}
                            </Badge>
                          </>
                        }
                      />
                    ))}
                  </Stack>
                )}
              </Surface>
            );
          })}
          </Stack>

          <Stack gap="md">
            <Surface>
              <Section
                title="Job detail"
                description={detail.data?.job ? 'Preview' : 'Select a job to preview'}
                action={
                  detail.data?.job ? (
                    <Button variant="default" onClick={() => navigate(`/jobs/${detail.data.job.id}`)}>
                      Open
                    </Button>
                  ) : null
                }
              >
                {detail.isLoading ? (
                  <SkeletonList count={2} />
                ) : detail.data?.job ? (
                  <Stack gap="sm">
                    <div>
                      <Text fw={850} style={{ letterSpacing: '-0.02em' }}>
                        {detail.data.job.title}
                      </Text>
                      <Group gap="xs" mt={6}>
                        <Pill variant="light">Stage: {detail.data.jobView.stage}</Pill>
                        <Pill variant="light">Due: {detail.data.jobView.dueBucket.replace('_', ' ')}</Pill>
                        <Pill variant="light">Status: {detail.data.jobView.status.replace('_', ' ')}</Pill>
                        {detail.data.jobView.riskLevel !== 'LOW' ? (
                          <Pill color={detail.data.jobView.riskLevel === 'HIGH' ? 'red' : 'orange'} variant="filled">
                            {detail.data.jobView.riskLevel} risk
                          </Pill>
                        ) : null}
                      </Group>
                      <Text size="xs" c="dimmed" mt={8}>
                        Why ranked here: {whyRankedHere(detail.data.jobView)}
                      </Text>
                    </div>

                    <Divider opacity={0.4} />

                    <Section title="Recent events" description="Append-only trail (newest first)">
                      <EventTimeline events={detail.data.events.slice(0, 5)} />
                    </Section>
                  </Stack>
                ) : (
                  <Text size="sm" c="dimmed">
                    Select a job to preview.
                  </Text>
                )}
              </Section>
            </Surface>
          </Stack>
        </SimpleGrid>
      ) : (
        <Stack gap="md">
          {BUCKETS.map((b) => {
            const jobs = byBucket.get(b.key) ?? [];
            return (
              <Surface key={b.key}>
                <Group justify="space-between" mb="xs">
                  <Text fw={800} style={{ letterSpacing: '-0.01em' }}>
                    {b.label}
                  </Text>
                  <Pill variant="light">{jobs.length}</Pill>
                </Group>
                {jobs.length === 0 ? (
                  <Text size="sm" c="dimmed">
                    Nothing here.
                  </Text>
                ) : (
                  <Stack gap="sm">
                    {jobs.slice(0, 8).map((j) => (
                      <ListRow
                        key={j.id}
                        title={j.title}
                        subtitle={`Stage ${j.stage} • Last ${new Date(j.lastEventAt).toLocaleString()}`}
                        meta={`Why ranked here: ${whyRankedHere(j)}`}
                        onClick={() => navigate(`/jobs/${j.id}`)}
                        right={
                          <>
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
                            <Badge color={statusColor(j.status)} variant="light">
                              {j.status.replace('_', ' ')}
                            </Badge>
                          </>
                        }
                      />
                    ))}
                  </Stack>
                )}
              </Surface>
            );
          })}
        </Stack>
      )}
    </Stack>
  );
}


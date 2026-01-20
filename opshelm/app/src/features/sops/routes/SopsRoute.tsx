import { Badge, Button, Card, Group, Select, Stack, Tabs, Text, TextInput, Textarea, Title } from '@mantine/core';
import { Drawer } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMemo, useState } from 'react';

import { useCreateSopVersion, useSopDetail, useSopsList, useUnlinkSop, useUpsertOverlay } from '../../../app/queries/useSops';
import { useAppStore } from '../../../app/store/useAppStore';
import type { CanonicalSopDoc, SopListFilters } from '../../../domain/types';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { Markdown } from '../../../shared/components/Markdown';
import { EmptyState, LoadingState } from '../../../shared/components/States';

const AREA_OPTIONS: { value: CanonicalSopDoc['area']; label: string }[] = [
  { value: 'STAGE', label: 'Stage' },
  { value: 'INSTALL', label: 'Install' },
  { value: 'QUALITY', label: 'Quality' },
  { value: 'SAFETY', label: 'Safety' },
  { value: 'TOOLS', label: 'Tools' },
  { value: 'GENERAL', label: 'General' },
];

export function SopsRoute() {
  const scope = useAppStore((s) => s.scope);
  const adminMode = useAppStore((s) => s.adminMode);
  const setAdminMode = useAppStore((s) => s.setAdminMode);

  const [search, setSearch] = useState('');
  const [area, setArea] = useState<CanonicalSopDoc['area'] | 'all'>('all');
  const [status, setStatus] = useState<CanonicalSopDoc['status'] | 'all'>('all');

  const filter: SopListFilters = useMemo(
    () => ({
      search: search.trim() || undefined,
      area: area === 'all' ? undefined : area,
      status: status === 'all' ? undefined : status,
    }),
    [search, area, status],
  );

  const { data, isLoading } = useSopsList(scope, filter);

  const [viewerOpened, viewer] = useDisclosure(false);
  const [editorOpened, editor] = useDisclosure(false);

  const [activeSopId, setActiveSopId] = useState<string | null>(null);
  const sopDetail = useSopDetail(scope, activeSopId ?? '');

  const overlayMutation = useUpsertOverlay(scope, activeSopId ?? '');
  const canonicalMutation = useCreateSopVersion(scope, activeSopId ?? '');
  const unlink = useUnlinkSop(scope);

  const [overlayDraft, setOverlayDraft] = useState('');
  const [overlaySummary, setOverlaySummary] = useState('Local notes update');

  const [canonicalDraft, setCanonicalDraft] = useState('');
  const [canonicalSummary, setCanonicalSummary] = useState('Canonical update');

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

  const openSop = (id: string) => {
    setActiveSopId(id);
    viewer.open();
  };

  const active = sopDetail.data;

  if (isLoading) return <LoadingState label="Loading SOPs…" />;
  if (!data || data.length === 0) return <EmptyState title="No SOPs" description="Seed SOPs should appear here." />;

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={2}>SOPs</Title>
          <Text size="sm" c="dimmed">
            Living SOPs: canonical + local overlay (append-only).
          </Text>
        </div>
        <Badge variant="light">{data.length}</Badge>
      </Group>

      <Card withBorder radius="md" padding="md">
        <Group grow>
          <TextInput label="Search" placeholder="Title or key…" value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          <Select
            label="Area"
            value={area}
            onChange={(v) => setArea((v as any) ?? 'all')}
            data={[{ value: 'all', label: 'All' }, ...AREA_OPTIONS]}
          />
          <Select
            label="Status"
            value={status}
            onChange={(v) => setStatus((v as any) ?? 'all')}
            data={[
              { value: 'all', label: 'All' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'DRAFT', label: 'Draft' },
              { value: 'DEPRECATED', label: 'Deprecated' },
            ]}
          />
        </Group>
      </Card>

      <Card withBorder radius="md" padding="md">
        <Group justify="space-between" align="flex-start">
          <div>
            <Text fw={700}>Insights (deterministic)</Text>
            <Text size="sm" c="dimmed">
              Derived from recent job flags/stages (no real AI).
            </Text>
          </div>
          <Badge variant="light">Shop: {scope.shopId}</Badge>
        </Group>

        <Stack mt="sm" gap="xs">
          {active?.insights.topFlagsByStage?.slice(0, 6).map((x) => (
            <Text key={`${x.stage}_${x.flag}`} size="sm">
              {x.stage}: {x.flag} ({x.count})
            </Text>
          )) ?? (
            <Text size="sm" c="dimmed">
              Open an SOP to see proposals.
            </Text>
          )}
        </Stack>
      </Card>

      <Stack gap="sm">
        {data.map((s) => (
          <Card key={s.id} withBorder radius="md" padding="md" onClick={() => openSop(s.id)} style={{ cursor: 'pointer' }}>
            <Group justify="space-between" align="flex-start">
              <div style={{ minWidth: 0 }}>
                <Text fw={700} lineClamp={1}>
                  {s.title}
                </Text>
                <Text size="sm" c="dimmed">
                  {s.area} • {s.status} • {s.canonicalKey}
                </Text>
              </div>
              <Button variant="default" size="sm" onClick={() => openSop(s.id)}>
                View
              </Button>
            </Group>
          </Card>
        ))}
      </Stack>

      <Drawer opened={viewerOpened} onClose={viewer.close} title="SOP" position="right" size="lg">
        {!activeSopId ? <EmptyState title="Select an SOP" /> : null}

        {activeSopId && sopDetail.isLoading ? <LoadingState label="Loading SOP…" /> : null}

        {activeSopId && active ? (
          <Stack>
            <Group justify="space-between" align="flex-start">
              <div>
                <Text fw={800}>{active.canonical.title}</Text>
                <Text size="sm" c="dimmed">
                  {active.canonical.area} • {active.canonical.status} • {active.canonical.canonicalKey}
                </Text>
              </div>
              <Button
                variant="default"
                size="sm"
                onClick={() => {
                  setOverlayDraft(active.effective.overlay?.markdown ?? '');
                  setOverlaySummary('Local notes update');
                  setCanonicalDraft(active.effective.canonicalVersion.markdown);
                  setCanonicalSummary('Canonical update');
                  editor.open();
                }}
              >
                Edit
              </Button>
            </Group>

            <Tabs defaultValue="effective">
              <Tabs.List>
                <Tabs.Tab value="effective">Effective</Tabs.Tab>
                <Tabs.Tab value="canonical">Canonical</Tabs.Tab>
                <Tabs.Tab value="local">Local notes</Tabs.Tab>
                <Tabs.Tab value="history">History</Tabs.Tab>
              </Tabs.List>

              <Tabs.Panel value="effective" pt="sm">
                <Markdown markdown={active.effective.effectiveMarkdown} />
              </Tabs.Panel>
              <Tabs.Panel value="canonical" pt="sm">
                <Markdown markdown={active.effective.canonicalVersion.markdown} />
              </Tabs.Panel>
              <Tabs.Panel value="local" pt="sm">
                {active.effective.overlay ? <Markdown markdown={active.effective.overlay.markdown} /> : <EmptyState title="No local notes yet" />}
              </Tabs.Panel>
              <Tabs.Panel value="history" pt="sm">
                <Text fw={700} mb="xs">
                  Canonical versions
                </Text>
                <Stack gap="xs" mb="md">
                  {active.versions.map((v) => (
                    <Text key={v.id} size="sm">
                      v{v.version} • {v.changeSummary} • {new Date(v.createdAt).toLocaleString()}
                    </Text>
                  ))}
                </Stack>

                <Text fw={700} mb="xs">
                  Local overlay revisions
                </Text>
                <Stack gap="xs">
                  {active.overlayHistory.length === 0 ? (
                    <Text size="sm" c="dimmed">
                      None yet.
                    </Text>
                  ) : (
                    active.overlayHistory.map((o) => (
                      <Text key={o.id} size="sm">
                        ov{o.overlayVersion} • {o.changeSummary} • {new Date(o.createdAt).toLocaleString()}
                      </Text>
                    ))
                  )}
                </Stack>

                <Text fw={700} mt="md" mb="xs">
                  Links (discoverability)
                </Text>
                <Stack gap="xs" mb="md">
                  {active.links.length === 0 ? (
                    <Text size="sm" c="dimmed">
                      No links yet.
                    </Text>
                  ) : (
                    active.links.map((l) => (
                      <Card key={l.id} withBorder radius="md" padding="sm">
                        <Group justify="space-between" align="flex-start">
                          <div>
                            <Text fw={600} size="sm">
                              {l.linkType} • {l.linkKey}
                            </Text>
                            <Text size="xs" c="dimmed">
                              {new Date(l.createdAt).toLocaleString()}
                            </Text>
                          </div>
                          <Button
                            size="xs"
                            color="red"
                            variant="light"
                            disabled={unlink.isPending}
                            onClick={() =>
                              openConfirm('Unlink SOP?', 'This removes the link (non-destructive; history remains via events).', async () => {
                                await unlink.mutateAsync({ canonicalSopId: active.canonical.id, linkType: l.linkType, linkKey: l.linkKey });
                                notifications.show({ message: 'Link removed.', color: 'green' });
                              })
                            }
                          >
                            Unlink
                          </Button>
                        </Group>
                      </Card>
                    ))
                  )}
                </Stack>

                <Text fw={700} mt="md" mb="xs">
                  Proposals (confirm-required)
                </Text>
                <Stack gap="sm">
                  {active.proposals.length === 0 ? (
                    <Text size="sm" c="dimmed">
                      No proposals right now.
                    </Text>
                  ) : (
                    active.proposals.map((p) => (
                      <Card key={p.id} withBorder radius="md" padding="md">
                        <Text fw={700}>{p.text}</Text>
                        <Text size="sm" c="dimmed" mb="sm">
                          {p.rationale}
                        </Text>
                        <Button
                          size="md"
                          onClick={() =>
                            openConfirm('Apply proposal?', 'This will create a new local overlay version (append-only).', async () => {
                              const current = active.effective.overlay?.markdown ?? '';
                              const next = (current ? `${current}\n` : '') + p.proposedOverlayPatch.appendMarkdown + '\n';
                              await overlayMutation.mutateAsync({ markdown: next, changeSummary: p.proposedOverlayPatch.changeSummary });
                              notifications.show({ message: 'Proposal applied (new overlay version).', color: 'green' });
                            })
                          }
                        >
                          Apply to local notes
                        </Button>
                      </Card>
                    ))
                  )}
                </Stack>
              </Tabs.Panel>
            </Tabs>
          </Stack>
        ) : null}
      </Drawer>

      <Drawer opened={editorOpened} onClose={editor.close} title="Edit SOP" position="bottom" size="xl">
        {!active ? <EmptyState title="Open an SOP first" /> : null}

        {active ? (
          <Stack>
            <Group justify="space-between">
              <Text fw={700}>Local overlay editor</Text>
              <Group>
                <Select
                  label="Admin mode (local)"
                  value={adminMode ? 'on' : 'off'}
                  onChange={(v) => setAdminMode(v === 'on')}
                  data={[
                    { value: 'off', label: 'Off' },
                    { value: 'on', label: 'On' },
                  ]}
                />
              </Group>
            </Group>

            <Card withBorder radius="md" padding="md">
              <Stack>
                <TextInput label="Change summary" value={overlaySummary} onChange={(e) => setOverlaySummary(e.currentTarget.value)} />
                <Textarea
                  label="Local notes (markdown)"
                  minRows={8}
                  value={overlayDraft}
                  onChange={(e) => setOverlayDraft(e.currentTarget.value)}
                />
                <Text fw={600}>Preview</Text>
                <Markdown markdown={overlayDraft || '_No local notes_'} />
                <Button
                  size="md"
                  disabled={overlayMutation.isPending}
                  onClick={() =>
                    openConfirm('Save local changes?', 'This creates a new overlay revision (append-only).', async () => {
                      await overlayMutation.mutateAsync({ markdown: overlayDraft, changeSummary: overlaySummary });
                      notifications.show({ message: 'Saved local overlay revision.', color: 'green' });
                      editor.close();
                    })
                  }
                >
                  Save local changes
                </Button>
              </Stack>
            </Card>

            {adminMode ? (
              <Card withBorder radius="md" padding="md">
                <Stack>
                  <Text fw={700}>Canonical editor (admin mode)</Text>
                  <Text size="sm" c="dimmed">
                    Append-only: saving creates a new canonical version (no destructive edit).
                  </Text>
                  <TextInput label="Change summary" value={canonicalSummary} onChange={(e) => setCanonicalSummary(e.currentTarget.value)} />
                  <Textarea label="Canonical markdown" minRows={8} value={canonicalDraft} onChange={(e) => setCanonicalDraft(e.currentTarget.value)} />
                  <Button
                    size="md"
                    disabled={canonicalMutation.isPending}
                    onClick={() =>
                      openConfirm('Save canonical version?', 'This creates a new canonical version (append-only).', async () => {
                        await canonicalMutation.mutateAsync({ markdown: canonicalDraft, changeSummary: canonicalSummary });
                        notifications.show({ message: 'Saved new canonical version.', color: 'green' });
                      })
                    }
                  >
                    Save canonical version
                  </Button>
                </Stack>
              </Card>
            ) : null}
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


import { ActionIcon, Badge, Button, Card, CopyButton, Group, Select, Stack, Table, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCopy, IconTrash } from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';

import { useAuth } from '../../../app/auth/AuthProvider';
import { createInvite, listMembers, removeMember } from '../../../app/repo/tenant/firestoreTenantRepo';
import type { Role } from '../../../domain/types';
import { useAppStore } from '../../../app/store/useAppStore';
import { EmptyState, LoadingState } from '../../../shared/components/States';

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'Owner', label: 'Owner' },
  { value: 'Lead', label: 'Lead' },
  { value: 'Contributor', label: 'Contributor' },
];

export function AdminMembersRoute() {
  const { user } = useAuth();
  const activeShopId = useAppStore((s) => s.activeShopId);
  const shopsById = useAppStore((s) => s.shopsById);
  const activeRole = useAppStore((s) => s.getActiveRole());

  const [membersLoading, setMembersLoading] = useState(true);
  const [members, setMembers] = useState<Awaited<ReturnType<typeof listMembers>>>([]);
  const [inviteRole, setInviteRole] = useState<Role>('Contributor');
  const [inviteUses, setInviteUses] = useState(1);
  const [inviteDays, setInviteDays] = useState(7);
  const [inviteResult, setInviteResult] = useState<{ code: string; link: string } | null>(null);

  const shopName = activeShopId ? shopsById[activeShopId]?.name ?? activeShopId : '(no shop)';

  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!activeShopId) return;
      setMembersLoading(true);
      try {
        const data = await listMembers(activeShopId);
        if (!cancelled) setMembers(data);
      } finally {
        if (!cancelled) setMembersLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [activeShopId]);

  const rows = useMemo(() => {
    return members.map((m) => (
      <Table.Tr key={m.uid}>
        <Table.Td>
          <Stack gap={2}>
            <Text fw={600}>{m.userDisplayName ?? m.userEmail ?? m.uid}</Text>
            {m.userEmail ? (
              <Text size="xs" c="dimmed">
                {m.userEmail}
              </Text>
            ) : null}
          </Stack>
        </Table.Td>
        <Table.Td>
          <Group justify="space-between" wrap="nowrap">
            <Badge variant="light">{m.role}</Badge>
            {activeRole === 'Owner' && user && m.uid !== user.uid ? (
              <ActionIcon
                variant="subtle"
                color="red"
                aria-label="Remove member"
                onClick={async () => {
                  if (!activeShopId) return;
                  const ok = window.confirm(`Remove this member from ${shopName}? They will lose access immediately.`);
                  if (!ok) return;
                  try {
                    await removeMember({ shopId: activeShopId, uid: m.uid });
                    setMembers((prev) => prev.filter((x) => x.uid !== m.uid));
                    notifications.show({ color: 'green', message: 'Member removed.' });
                  } catch (e) {
                    notifications.show({ color: 'red', title: 'Remove failed', message: e instanceof Error ? e.message : 'Unknown error' });
                  }
                }}
              >
                <IconTrash size={16} />
              </ActionIcon>
            ) : null}
          </Group>
        </Table.Td>
      </Table.Tr>
    ));
  }, [members, activeRole, user, activeShopId, shopName]);

  if (!activeShopId) return <EmptyState title="No active shop" description="Pick a shop in onboarding first." />;
  if (membersLoading) return <LoadingState label="Loading members…" />;

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>Members</Title>
        <Text size="sm" c="dimmed">
          {shopName}
        </Text>
      </div>

      <Card withBorder radius="md" padding="md">
        <Stack gap="sm">
          <Group justify="space-between">
            <Text fw={600}>Team</Text>
            <Text size="sm" c="dimmed">
              {members.length} member{members.length === 1 ? '' : 's'}
            </Text>
          </Group>
          <Table striped highlightOnHover withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>User</Table.Th>
                <Table.Th>Role</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>{rows}</Table.Tbody>
          </Table>
        </Stack>
      </Card>

      <Card withBorder radius="md" padding="md">
        <Stack gap="sm">
          <Text fw={600}>Create invite</Text>
          <Group grow align="flex-end">
            <Select label="Role" data={ROLE_OPTIONS} value={inviteRole} onChange={(v) => setInviteRole((v as Role) ?? 'Contributor')} />
            <Select
              label="Uses"
              data={[{ value: '1', label: '1' }, { value: '5', label: '5' }]}
              value={String(inviteUses)}
              onChange={(v) => setInviteUses(Number(v ?? '1'))}
            />
            <Select
              label="Expires"
              data={[
                { value: '1', label: '1 day' },
                { value: '7', label: '7 days' },
                { value: '30', label: '30 days' },
              ]}
              value={String(inviteDays)}
              onChange={(v) => setInviteDays(Number(v ?? '7'))}
            />
          </Group>
          <Button
            onClick={async () => {
              if (!user) return;
              try {
                const invite = await createInvite({
                  shopId: activeShopId,
                  role: inviteRole,
                  createdByUid: user.uid,
                  usesRemaining: inviteUses,
                  expiresInDays: inviteDays,
                });
                const link = `${window.location.origin}/onboarding?invite=${invite.id}`;
                setInviteResult({ code: invite.id, link });
                notifications.show({ color: 'green', message: 'Invite created.' });
              } catch (e) {
                notifications.show({ color: 'red', title: 'Invite failed', message: e instanceof Error ? e.message : 'Unknown error' });
              }
            }}
          >
            Create invite
          </Button>

          {inviteResult ? (
            <Stack gap="xs">
              <Text size="sm">
                Code: <Text span fw={700}>{inviteResult.code}</Text>
              </Text>
              <Group gap="xs" wrap="nowrap">
                <Text size="sm" lineClamp={1} style={{ flex: 1 }}>
                  {inviteResult.link}
                </Text>
                <CopyButton value={inviteResult.link}>
                  {({ copy }) => (
                    <ActionIcon
                      variant="light"
                      aria-label="Copy invite link"
                      onClick={() => {
                        copy();
                        notifications.show({ color: 'blue', message: 'Copied invite link.' });
                      }}
                    >
                      <IconCopy size={16} />
                    </ActionIcon>
                  )}
                </CopyButton>
              </Group>
            </Stack>
          ) : null}
        </Stack>
      </Card>
    </Stack>
  );
}


import { Button, Card, Center, Container, Divider, Group, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';

import { useAuth } from '../../../app/auth/AuthProvider';
import { createShopWithOwner, getShop, redeemInviteTransaction } from '../../../app/repo/tenant/firestoreTenantRepo';
import { useAppStore } from '../../../app/store/useAppStore';
import { LoadingState } from '../../../shared/components/States';

export function OnboardingRoute() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const location = useLocation();
  const fromRaw = typeof (location.state as { from?: unknown } | null)?.from === 'string' ? (location.state as { from: string }).from : null;
  const from = fromRaw && !fromRaw.startsWith('/onboarding') && !fromRaw.startsWith('/login') ? fromRaw : null;

  const memberships = useAppStore((s) => s.memberships);
  const activeShopId = useAppStore((s) => s.activeShopId);
  const setActiveShopId = useAppStore((s) => s.setActiveShopId);
  const setMemberships = useAppStore((s) => s.setMemberships);
  const upsertShop = useAppStore((s) => s.upsertShop);
  const tenantLoading = useAppStore((s) => s.tenantLoading);

  const [shopName, setShopName] = useState('');
  const [inviteCode, setInviteCode] = useState(params.get('invite') ?? '');
  const [busy, setBusy] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  if (activeShopId) return <Navigate to={from ?? '/today'} replace />;
  if (tenantLoading) return <LoadingState label="Loading shop…" />;
  // If memberships exist but activeShopId isn't set yet, let TenantBootstrap settle.
  if (memberships.length > 0) return <LoadingState label="Finishing setup…" />;

  async function run<T>(fn: () => Promise<T>, successMessage: string) {
    setBusy(true);
    try {
      const result = await fn();
      notifications.show({ color: 'green', message: successMessage });
      return result;
    } catch (e) {
      notifications.show({ color: 'red', title: 'Onboarding failed', message: e instanceof Error ? e.message : 'Unknown error' });
      throw e;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Center mih="100vh" p="md">
      <Container size={520} w="100%">
        <Stack gap="md">
          <div>
            <Title order={2}>Create or join your shop</Title>
            <Text size="sm" c="dimmed">
              OpsHelm is shop-owned. Create a shop for your team, or join an existing one with an invite code.
            </Text>
          </div>

          <Card withBorder radius="md" padding="lg">
            <Stack gap="sm">
              <Group justify="space-between" align="flex-end">
                <div>
                  <Text fw={700}>Create a shop</Text>
                  <Text size="sm" c="dimmed">
                    For the pilot, shop names are unique.
                  </Text>
                </div>
              </Group>

              <TextInput
                label="Shop name"
                placeholder="e.g. Acme Stoneworks"
                value={shopName}
                onChange={(e) => setShopName(e.currentTarget.value)}
                autoComplete="organization"
              />
              <Button
                size="md"
                loading={busy}
                disabled={busy || !shopName.trim()}
                onClick={() =>
                  run(
                    async () => {
                      const { shop, membership } = await createShopWithOwner({
                        name: shopName,
                        owner: { uid: user.uid, email: user.email, displayName: user.displayName },
                      });
                      upsertShop(shop);
                      setMemberships([membership]);
                      setActiveShopId(shop.id);
                    },
                    'Shop created.',
                  )
                }
              >
                Create shop
              </Button>
            </Stack>
          </Card>

          <Divider label="or" />

          <Card withBorder radius="md" padding="lg">
            <Stack gap="sm">
              <Group justify="space-between" align="flex-end">
                <div>
                  <Text fw={700}>Join with invite</Text>
                  <Text size="sm" c="dimmed">
                    Paste the invite code you were sent.
                  </Text>
                </div>
              </Group>

              <TextInput
                label="Invite code"
                placeholder="e.g. XyZ123…"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.currentTarget.value)}
                autoComplete="one-time-code"
              />
              <Button
                size="md"
                variant="default"
                loading={busy}
                disabled={busy || !inviteCode.trim()}
                onClick={() =>
                  run(
                    async () => {
                      const res = await redeemInviteTransaction({
                        inviteId: inviteCode.trim(),
                        uid: user.uid,
                        userEmail: user.email,
                        userDisplayName: user.displayName,
                      });
                      const shop = await getShop(res.shopId);
                      if (shop) upsertShop(shop);
                      setMemberships([
                        {
                          shopId: res.shopId,
                          uid: user.uid,
                          role: res.role,
                          createdAt: new Date().toISOString(),
                          userEmail: user.email ?? undefined,
                          userDisplayName: user.displayName ?? undefined,
                        },
                      ]);
                      setActiveShopId(res.shopId);
                    },
                    'Joined shop.',
                  )
                }
              >
                Redeem invite
              </Button>
            </Stack>
          </Card>

          <Text size="xs" c="dimmed">
            Roles are simple: Owner / Lead / Contributor. No complex permissions.
          </Text>
        </Stack>
      </Container>
    </Center>
  );
}


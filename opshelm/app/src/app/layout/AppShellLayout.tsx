import {
  ActionIcon,
  AppShell,
  Burger,
  Button,
  Group,
  Menu,
  Text,
  TextInput,
  useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { IconBook2, IconLogout, IconMoonStars, IconSearch, IconSettings, IconSunHigh } from '@tabler/icons-react';
import { Outlet, useNavigate } from 'react-router-dom';

import { useAuth } from '../auth/AuthProvider';
import { useAppStore } from '../store/useAppStore';
import { BottomTabsNav } from './BottomTabsNav';
import { LeftRailNav } from './LeftRailNav';

export function AppShellLayout() {
  const isDesktop = useMediaQuery('(min-width: 900px)');
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const [mobileOpened, mobileHandlers] = useDisclosure(false);
  const { user, signOut } = useAuth();
  const scope = useAppStore((s) => s.scope);
  const activeShopId = useAppStore((s) => s.activeShopId);
  const shopsById = useAppStore((s) => s.shopsById);
  const navigate = useNavigate();
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  const showLeftRail = Boolean(isDesktop);
  const shopName = activeShopId ? shopsById[activeShopId]?.name ?? activeShopId : scope.shopId;
  const effectiveScheme = colorScheme === 'auto' ? (prefersDark ? 'dark' : 'light') : colorScheme;

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={
        showLeftRail
          ? {
              width: 260,
              breakpoint: 'sm',
              collapsed: { mobile: !mobileOpened, desktop: false },
            }
          : undefined
      }
      footer={!showLeftRail ? { height: 64 } : undefined}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
            {showLeftRail ? (
              <Burger opened={mobileOpened} onClick={mobileHandlers.toggle} hiddenFrom="sm" size="sm" />
            ) : null}
            <div style={{ minWidth: 0 }}>
              <Text fw={800} style={{ letterSpacing: '-0.02em' }} lineClamp={1}>
                OpsHelm
              </Text>
              <Text c="dimmed" size="xs" lineClamp={1}>
                {shopName}
              </Text>
            </div>
          </Group>

          {showLeftRail ? (
            <TextInput
              placeholder="Search jobs…"
              leftSection={<IconSearch size={16} />}
              aria-label="Search"
              styles={{
                root: { width: 360, maxWidth: '40vw' },
              }}
            />
          ) : null}

          <Group gap="xs" wrap="nowrap">
            <Button onClick={() => navigate('/update')} visibleFrom="sm">
              Log update
            </Button>

            {!showLeftRail ? (
              <ActionIcon aria-label="SOPs" onClick={() => navigate('/sops')}>
                <IconBook2 size={20} />
              </ActionIcon>
            ) : null}

            <ActionIcon
              aria-label={effectiveScheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => setColorScheme(effectiveScheme === 'dark' ? 'light' : 'dark')}
            >
              {effectiveScheme === 'dark' ? <IconSunHigh size={20} /> : <IconMoonStars size={20} />}
            </ActionIcon>

            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon aria-label="Account">
                  <IconSettings size={20} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{user?.email ?? 'Account'}</Menu.Label>
                <Menu.Item
                  leftSection={<IconLogout size={16} />}
                  onClick={async () => {
                    await signOut();
                    navigate('/login', { replace: true });
                  }}
                >
                  Sign out
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      {showLeftRail ? (
        <AppShell.Navbar p="sm">
          <LeftRailNav onNavigate={() => mobileHandlers.close()} />
        </AppShell.Navbar>
      ) : null}

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>

      {!showLeftRail ? (
        <AppShell.Footer p="xs">
          <BottomTabsNav />
        </AppShell.Footer>
      ) : null}
    </AppShell>
  );
}


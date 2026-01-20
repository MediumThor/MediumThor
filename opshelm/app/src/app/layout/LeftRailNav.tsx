import { Divider, NavLink, Stack, Text } from '@mantine/core';
import { NavLink as RouterNavLink, useLocation } from 'react-router-dom';

import { useAppStore } from '../store/useAppStore';
import { PRIMARY_NAV_ITEMS, SECONDARY_NAV_ITEMS } from './navItems';

export function LeftRailNav({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const role = useAppStore((s) => s.getActiveRole());

  return (
    <Stack gap={10}>
      <Text size="xs" c="dimmed" fw={700} tt="uppercase" px="xs">
        Navigate
      </Text>
      {PRIMARY_NAV_ITEMS.map((item) => {
        const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            component={RouterNavLink}
            to={item.path}
            label={item.label}
            leftSection={<Icon size={18} />}
            active={active}
            onClick={onNavigate}
            variant="subtle"
            style={{
              borderRadius: 16,
              paddingTop: 10,
              paddingBottom: 10,
            }}
          />
        );
      })}
      <Divider my="sm" opacity={0.6} />
      <Text size="xs" c="dimmed" fw={700} tt="uppercase" px="xs">
        Tools
      </Text>
      {SECONDARY_NAV_ITEMS.map((item) => {
        if (item.path === '/admin/members' && !(role === 'Owner' || role === 'Lead')) return null;
        const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            component={RouterNavLink}
            to={item.path}
            label={item.label}
            leftSection={<Icon size={18} />}
            active={active}
            onClick={onNavigate}
            variant="subtle"
            style={{
              borderRadius: 16,
              paddingTop: 10,
              paddingBottom: 10,
            }}
          />
        );
      })}
    </Stack>
  );
}


import { ActionIcon, Group, Paper, Text, UnstyledButton, useMantineColorScheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { NavLink as RouterNavLink, useLocation } from 'react-router-dom';

import { PRIMARY_NAV_ITEMS } from './navItems';

export function BottomTabsNav() {
  const location = useLocation();
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const { colorScheme } = useMantineColorScheme();
  const effectiveScheme = colorScheme === 'auto' ? (prefersDark ? 'dark' : 'light') : colorScheme;

  return (
    <Paper
      shadow="sm"
      radius="xl"
      p={6}
      style={{
        height: '100%',
        maxWidth: 520,
        marginInline: 'auto',
        backdropFilter: 'blur(18px)',
        backgroundColor: effectiveScheme === 'dark' ? 'rgba(23, 27, 35, 0.88)' : 'rgba(248, 250, 252, 0.92)',
        border: effectiveScheme === 'dark' ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid rgba(15, 23, 42, 0.06)',
      }}
    >
      <Group justify="space-between" align="center" h="100%" gap={4} wrap="nowrap">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
          const Icon = item.icon;
          return (
            <UnstyledButton
              key={item.path}
              component={RouterNavLink}
              to={item.path}
              aria-current={active ? 'page' : undefined}
              style={{
                textDecoration: 'none',
                flex: 1,
                borderRadius: 999,
                padding: '8px 10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                background: active ? 'var(--mantine-primary-color-filled)' : 'transparent',
                transition: 'background-color 120ms ease',
              }}
            >
              <Group gap={8} wrap="nowrap" align="center">
                <ActionIcon
                  variant={active ? 'transparent' : 'subtle'}
                  aria-label={item.label}
                  color={active ? 'gray' : undefined}
                  style={{
                    color: active ? 'white' : undefined,
                  }}
                >
                  <Icon size={20} />
                </ActionIcon>
                <Text
                  size="sm"
                  fw={active ? 700 : 600}
                  style={{
                    color: active ? 'white' : 'var(--mantine-color-dimmed)',
                    letterSpacing: '-0.01em',
                  }}
                  visibleFrom="xs"
                >
                  {item.label}
                </Text>
              </Group>
            </UnstyledButton>
          );
        })}
      </Group>
    </Paper>
  );
}


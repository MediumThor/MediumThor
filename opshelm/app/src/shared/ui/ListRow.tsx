import { Group, Paper, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

export function ListRow(props: {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  meta?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
}) {
  const { title, subtitle, left, right, meta, selected, onClick } = props;

  return (
    <Paper
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') onClick();
            }
          : undefined
      }
      p="md"
      radius="xl"
      shadow="xs"
      style={{
        cursor: onClick ? 'pointer' : undefined,
        border: selected ? '1px solid var(--mantine-primary-color-filled)' : '1px solid var(--mantine-color-default-border)',
        background: 'var(--mantine-color-default)',
        transition: 'transform 120ms ease, border-color 120ms ease',
      }}
    >
      <Group justify="space-between" wrap="nowrap" align="flex-start" gap="md">
        <Group gap="md" wrap="nowrap" align="flex-start" style={{ minWidth: 0 }}>
          {left ? <div>{left}</div> : null}
          <Stack gap={4} style={{ minWidth: 0 }}>
            <Text fw={750} lineClamp={1} style={{ letterSpacing: '-0.01em' }}>
              {title}
            </Text>
            {subtitle ? (
              <Text size="sm" c="dimmed" lineClamp={1}>
                {subtitle}
              </Text>
            ) : null}
            {meta ? (
              <Text size="xs" c="dimmed" lineClamp={2}>
                {meta}
              </Text>
            ) : null}
          </Stack>
        </Group>
        {right ? <Group gap="xs" wrap="nowrap">{right}</Group> : null}
      </Group>
    </Paper>
  );
}


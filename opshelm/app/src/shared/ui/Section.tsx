import { Group, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

export function Section(props: { title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  const { title, description, action, children } = props;
  return (
    <Stack gap="sm">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <Stack gap={2}>
          <Text fw={750} style={{ letterSpacing: '-0.01em' }}>
            {title}
          </Text>
          {description ? (
            <Text size="sm" c="dimmed">
              {description}
            </Text>
          ) : null}
        </Stack>
        {action ? <div>{action}</div> : null}
      </Group>
      {children}
    </Stack>
  );
}


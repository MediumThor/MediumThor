import { Group, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';

export function PageHeader(props: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  right?: ReactNode;
}) {
  const { title, subtitle, actions, right } = props;
  return (
    <Group justify="space-between" align="flex-end" wrap="wrap" gap="md">
      <Stack gap={4} style={{ minWidth: 0 }}>
        <Title order={2} style={{ letterSpacing: '-0.02em' }} lineClamp={1}>
          {title}
        </Title>
        {subtitle ? (
          <Text size="sm" c="dimmed">
            {subtitle}
          </Text>
        ) : null}
      </Stack>
      {actions ? <Group gap="xs">{actions}</Group> : right ? <div>{right}</div> : null}
    </Group>
  );
}


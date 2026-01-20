import { Button, Center, Stack, Text, ThemeIcon } from '@mantine/core';
import type { ReactNode } from 'react';

export function EmptyState(props: {
  title: string;
  description?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { title, description, icon, actionLabel, onAction } = props;
  return (
    <Center py="xl">
      <Stack align="center" gap={8} style={{ maxWidth: 420, textAlign: 'center' }}>
        {icon ? (
          <ThemeIcon radius="xl" size={52} variant="light">
            {icon}
          </ThemeIcon>
        ) : null}
        <Text fw={750} style={{ letterSpacing: '-0.01em' }}>
          {title}
        </Text>
        {description ? (
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        ) : null}
        {actionLabel && onAction ? (
          <Button mt="xs" onClick={onAction}>
            {actionLabel}
          </Button>
        ) : null}
      </Stack>
    </Center>
  );
}


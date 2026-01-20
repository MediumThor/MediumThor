import { Group, Paper, Skeleton, Stack } from '@mantine/core';

export function SkeletonCard() {
  return (
    <Paper p="md" radius="xl" shadow="xs" style={{ border: '1px solid var(--mantine-color-default-border)' }}>
      <Stack gap="sm">
        <Group justify="space-between">
          <Skeleton height={14} width="50%" radius="xl" />
          <Skeleton height={14} width={64} radius="xl" />
        </Group>
        <Skeleton height={10} width="80%" radius="xl" />
        <Group>
          <Skeleton height={22} width={72} radius="xl" />
          <Skeleton height={22} width={88} radius="xl" />
        </Group>
      </Stack>
    </Paper>
  );
}


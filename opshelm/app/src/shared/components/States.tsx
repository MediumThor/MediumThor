import { Alert, Center, Loader, Stack, Text } from '@mantine/core';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <Center py="xl">
      <Stack align="center" gap="xs">
        <Loader />
        <Text size="sm" c="dimmed">
          {label}
        </Text>
      </Stack>
    </Center>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <Center py="xl">
      <Stack align="center" gap="xs">
        <Text fw={600}>{title}</Text>
        {description ? (
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        ) : null}
      </Stack>
    </Center>
  );
}

export function ErrorState({ title, description }: { title: string; description?: string }) {
  return (
    <Alert color="red" title={title}>
      {description ? <Text size="sm">{description}</Text> : null}
    </Alert>
  );
}


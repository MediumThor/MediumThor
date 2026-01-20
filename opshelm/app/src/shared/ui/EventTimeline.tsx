import { Group, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconClock } from '@tabler/icons-react';

import type { Event } from '../../domain/types';

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

export function EventTimeline({ events }: { events: Event[] }) {
  if (!events.length) {
    return (
      <Text size="sm" c="dimmed">
        No events yet.
      </Text>
    );
  }

  return (
    <Stack gap="sm">
      {events.map((e) => (
        <Group key={e.id} align="flex-start" gap="sm" wrap="nowrap">
          <ThemeIcon radius="xl" variant="light">
            <IconClock size={18} />
          </ThemeIcon>
          <Stack gap={2} style={{ minWidth: 0, flex: 1 }}>
            <Text fw={700} style={{ letterSpacing: '-0.01em' }} lineClamp={1}>
              {e.type}
            </Text>
            <Text size="xs" c="dimmed">
              {formatWhen(e.at)} • {e.actor.kind}
            </Text>
          </Stack>
        </Group>
      ))}
    </Stack>
  );
}


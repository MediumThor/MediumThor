import { Badge, type BadgeProps } from '@mantine/core';

export function Pill(props: BadgeProps) {
  return <Badge radius="xl" size="sm" {...props} />;
}


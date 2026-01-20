import { Stack } from '@mantine/core';

import { SkeletonCard } from './SkeletonCard';

export function SkeletonList({ count = 6 }: { count?: number }) {
  return (
    <Stack gap="sm">
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonCard key={idx} />
      ))}
    </Stack>
  );
}


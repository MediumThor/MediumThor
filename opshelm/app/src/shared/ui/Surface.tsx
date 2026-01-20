import type { ReactNode } from 'react';
import { Paper, type PaperProps } from '@mantine/core';

type SurfaceProps = PaperProps & { children?: ReactNode };

export function Surface(props: SurfaceProps) {
  const { children, ...rest } = props;
  return (
    <Paper
      shadow="xs"
      p="md"
      {...rest}
      style={{
        border: '1px solid var(--mantine-color-default-border)',
        background: 'var(--mantine-color-default)',
        ...(rest.style ?? {}),
      }}
    >
      {children}
    </Paper>
  );
}


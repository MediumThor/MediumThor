import { Button, Group, Paper, Stack, Text } from '@mantine/core';

import type { AISuggestion } from '../../domain/types';

export function ProposalCard(props: {
  suggestion: AISuggestion;
  why?: string;
  confirmLabel?: string;
  dismissLabel?: string;
  onConfirm: (choice?: string) => void;
  onDismiss?: () => void;
}) {
  const { suggestion, why, confirmLabel = 'Confirm', dismissLabel = 'Not now', onConfirm, onDismiss } = props;
  const isQuestion = suggestion.kind === 'binary_question' && suggestion.options;

  return (
    <Paper p="md" radius="xl" shadow="xs" style={{ border: '1px solid var(--mantine-color-default-border)' }}>
      <Stack gap="sm">
        <div>
          <Text fw={750} style={{ letterSpacing: '-0.01em' }}>
            {suggestion.kind === 'binary_question' ? 'Question' : 'Proposal'}
          </Text>
          <Text size="sm" c="dimmed">
            {suggestion.text}
          </Text>
          {why ? (
            <Text size="xs" c="dimmed" mt={6}>
              Why: {why}
            </Text>
          ) : null}
        </div>

        {isQuestion ? (
          <Group gap="sm">
            <Button onClick={() => onConfirm(suggestion.options![0])}>{suggestion.options![0]}</Button>
            <Button variant="default" onClick={() => onConfirm(suggestion.options![1])}>
              {suggestion.options![1]}
            </Button>
            {onDismiss ? (
              <Button variant="subtle" color="gray" onClick={onDismiss}>
                {dismissLabel}
              </Button>
            ) : null}
          </Group>
        ) : (
          <Group gap="sm">
            <Button onClick={() => onConfirm()}>{confirmLabel}</Button>
            {onDismiss ? (
              <Button variant="subtle" color="gray" onClick={onDismiss}>
                {dismissLabel}
              </Button>
            ) : null}
          </Group>
        )}
      </Stack>
    </Paper>
  );
}


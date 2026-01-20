import { Button, Group, Select, Stack } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useMitigateRisk, useRisks } from '../../../app/queries/useRisks';
import { useAppStore } from '../../../app/store/useAppStore';
import { LoadingState } from '../../../shared/components/States';
import { EmptyState, ListRow, PageHeader, Pill, Section, Surface } from '../../../shared/ui';

export function RisksRoute() {
  const scope = useAppStore((s) => s.scope);
  const { data, isLoading } = useRisks(scope);
  const mitigate = useMitigateRisk(scope);
  const navigate = useNavigate();

  const [severity, setSeverity] = useState<'all' | 'LOW' | 'MED' | 'HIGH'>('all');
  const [status, setStatus] = useState<'all' | 'open' | 'acknowledged' | 'mitigated'>('all');

  const filtered = useMemo(() => {
    const list = data ?? [];
    return list.filter((r) => (severity === 'all' ? true : r.level === severity)).filter((r) => (status === 'all' ? true : r.status === status));
  }, [data, severity, status]);

  if (isLoading) return <LoadingState label="Loading risks…" />;
  if (!data || data.length === 0) return <EmptyState title="No risks yet" description="Risks are derived deterministically from job state + events." />;

  const grouped = useMemo(() => {
    const g: Record<'HIGH' | 'MED' | 'LOW', typeof filtered> = { HIGH: [], MED: [], LOW: [] };
    for (const r of filtered) g[r.level].push(r);
    return g;
  }, [filtered]);

  return (
    <Stack gap="md">
      <PageHeader title="Risks" subtitle="Derived watch-outs with clear next actions (not ERP)." right={<Pill variant="light">{filtered.length} shown</Pill>} />

      <Surface>
        <Group grow align="flex-end">
          <Select
            label="Severity"
            value={severity}
            onChange={(v) => setSeverity((v as any) ?? 'all')}
            data={[
              { value: 'all', label: 'All' },
              { value: 'HIGH', label: 'High' },
              { value: 'MED', label: 'Med' },
              { value: 'LOW', label: 'Low' },
            ]}
          />
          <Select
            label="Status"
            value={status}
            onChange={(v) => setStatus((v as any) ?? 'all')}
            data={[
              { value: 'all', label: 'All' },
              { value: 'open', label: 'Open' },
              { value: 'acknowledged', label: 'Ack' },
              { value: 'mitigated', label: 'Mitigated' },
            ]}
          />
        </Group>
      </Surface>

      <Stack gap="md">
        {(['HIGH', 'MED', 'LOW'] as const).map((lvl) => {
          const items = grouped[lvl];
          if (!items.length) return null;
          return (
            <Surface key={lvl}>
              <Section
                title={lvl === 'HIGH' ? 'High risk' : lvl === 'MED' ? 'Medium risk' : 'Low risk'}
                description={lvl === 'HIGH' ? 'Handle first.' : lvl === 'MED' ? 'Worth attention soon.' : 'Keep an eye on it.'}
              >
                <Stack gap="sm">
                  {items.map((r) => (
                    <ListRow
                      key={r.id}
                      title={r.reasons[0] ?? r.ruleId}
                      subtitle={r.suggestedNextAction}
                      meta={r.reasons.length > 1 ? `Why: ${r.reasons.join(' • ')}` : `Rule: ${r.ruleId}`}
                      onClick={() => navigate(`/jobs/${r.jobId}`)}
                      right={
                        <>
                          <Pill color={r.level === 'HIGH' ? 'red' : r.level === 'MED' ? 'orange' : 'gray'} variant="filled">
                            {r.level}
                          </Pill>
                          <Pill variant="light">{r.status}</Pill>
                          <Button
                            size="sm"
                            variant="default"
                            disabled={r.status === 'mitigated' || mitigate.isPending}
                            onClick={async (e) => {
                              e.stopPropagation();
                              await mitigate.mutateAsync({ jobId: r.jobId, riskId: r.id });
                              notifications.show({ message: 'Risk mitigated (event appended).', color: 'green' });
                            }}
                          >
                            Mitigate
                          </Button>
                        </>
                      }
                    />
                  ))}
                </Stack>
              </Section>
            </Surface>
          );
        })}
      </Stack>
    </Stack>
  );
}


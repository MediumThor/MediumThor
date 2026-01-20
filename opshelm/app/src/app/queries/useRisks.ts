import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { RiskItem, Scope } from '../../domain/types';
import { repo } from '../repo/repo';
import { qk } from './queryKeys';

export function useRisks(scope: Scope) {
  return useQuery({
    queryKey: qk.risks(scope),
    queryFn: async (): Promise<RiskItem[]> => repo.listRisks(scope),
  });
}

export function useMitigateRisk(scope: Scope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { jobId: string; riskId: string }) => {
      const ruleId = input.riskId.replace(`risk_${input.jobId}_`, '');
      repo.appendEvent(scope, input.jobId, {
        type: 'RISK_STATUS_SET',
        payload: { riskId: input.riskId, ruleId, status: 'mitigated' },
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.risks(scope) });
      await qc.invalidateQueries({ queryKey: qk.jobViews(scope) });
    },
  });
}


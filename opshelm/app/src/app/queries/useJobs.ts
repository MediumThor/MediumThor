import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { DueBucket, Event, JobDetail, JobView, Scope, Stage } from '../../domain/types';
import { repo } from '../repo/repo';
import { qk } from './queryKeys';

export function useJobViews(scope: Scope) {
  return useQuery({
    queryKey: qk.jobViews(scope),
    queryFn: async (): Promise<JobView[]> => repo.listJobViews(scope),
  });
}

export function useJobDetail(scope: Scope, jobId: string) {
  return useQuery({
    queryKey: qk.jobDetail(scope, jobId),
    queryFn: async (): Promise<JobDetail> => {
      const detail = repo.getJobDetail(scope, jobId);
      if (!detail) throw new Error('Job not found');
      return detail;
    },
    enabled: Boolean(jobId),
  });
}

export function useAppendEvent(scope: Scope, jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { type: Event['type']; payload: Record<string, unknown> }) => repo.appendEvent(scope, jobId, input),
    onSuccess: async () => {
      // Append-only: safest is to refetch projections and details.
      await qc.invalidateQueries({ queryKey: qk.jobViews(scope) });
      await qc.invalidateQueries({ queryKey: qk.jobDetail(scope, jobId) });
      await qc.invalidateQueries({ queryKey: qk.risks(scope) });
    },
  });
}

export function useCreateJob(scope: Scope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title: string; stage: Stage; dueBucket: DueBucket }) => repo.createJob(scope, input.title, input.stage, input.dueBucket),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.jobViews(scope) });
      await qc.invalidateQueries({ queryKey: qk.risks(scope) });
    },
  });
}

export function useSetProblemFlags(scope: Scope, jobId: string) {
  return useAppendEvent(scope, jobId);
}


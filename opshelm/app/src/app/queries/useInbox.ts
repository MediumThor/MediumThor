import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { InboxSubmission, Scope } from '../../domain/types';
import { repo } from '../repo/repo';
import { qk } from './queryKeys';

export function useInbox(scope: Scope, triageState: InboxSubmission['triageState']) {
  return useQuery({
    queryKey: qk.inbox(scope, triageState),
    queryFn: async () => repo.listInbox(scope, triageState),
  });
}

export function useSetInboxTriage(scope: Scope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { submissionId: string; triageState: InboxSubmission['triageState'] }) => {
      repo.setInboxTriage(scope, input.submissionId, input.triageState);
    },
    onSuccess: async () => {
      // Invalidate all triage tabs for this scope.
      await qc.invalidateQueries({ queryKey: ['inbox', scope.teamId, scope.shopId], exact: false });
    },
  });
}

export function useLinkInboxToJob(scope: Scope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { submissionId: string; jobId: string }) => {
      repo.linkInboxToJob(scope, input.submissionId, input.jobId);
    },
    onSuccess: async () => {
      // Invalidate all triage tabs for this scope.
      await qc.invalidateQueries({ queryKey: ['inbox', scope.teamId, scope.shopId], exact: false });
      await qc.invalidateQueries({ queryKey: qk.jobViews(scope) });
    },
  });
}


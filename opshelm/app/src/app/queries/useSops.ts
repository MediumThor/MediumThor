import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CanonicalSopDoc, ProblemFlag, Scope, SopLinkType, SopListFilters, SopStatus, Stage } from '../../domain/types';
import { repo } from '../repo/repo';
import { qk } from './queryKeys';

function filterKey(filter?: SopListFilters): string {
  return JSON.stringify(filter ?? {});
}

export function useSopsList(scope: Scope, filter?: SopListFilters) {
  return useQuery({
    queryKey: qk.sops(scope, filterKey(filter)),
    queryFn: async (): Promise<CanonicalSopDoc[]> => repo.listSops(scope, filter),
  });
}

export function useSopDetail(scope: Scope, canonicalSopId: string) {
  return useQuery({
    queryKey: qk.sopDetail(scope, canonicalSopId),
    queryFn: async () => repo.getSop(scope, canonicalSopId),
  });
}

export function useSopsForLink(scope: Scope, input: { stage?: Stage; flags?: ProblemFlag[]; jobId?: string }) {
  const key = JSON.stringify(input);
  return useQuery({
    queryKey: qk.sopsForLink(scope, key),
    queryFn: async (): Promise<CanonicalSopDoc[]> => repo.listSopsForLink(scope, input),
  });
}

export function useUpsertOverlay(scope: Scope, canonicalSopId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { markdown: string; changeSummary: string }) => repo.upsertShopOverlay(scope, canonicalSopId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.sopDetail(scope, canonicalSopId) });
      await qc.invalidateQueries({ queryKey: ['sops', scope.teamId, scope.shopId] });
    },
  });
}

export function useCreateSopVersion(scope: Scope, canonicalSopId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { markdown: string; changeSummary: string }) => repo.createSopVersion(scope, canonicalSopId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.sopDetail(scope, canonicalSopId) });
    },
  });
}

export function useCreateCanonicalSop(scope: Scope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { canonicalKey: string; title: string; area: CanonicalSopDoc['area']; status?: SopStatus; markdown: string; changeSummary: string }) =>
      repo.createCanonicalSop(scope, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['sops', scope.teamId, scope.shopId] });
    },
  });
}

export function useLinkSop(scope: Scope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { canonicalSopId: string; linkType: SopLinkType; linkKey: string }) => repo.linkSop(scope, input),
    onSuccess: async (_data, vars) => {
      await qc.invalidateQueries({ queryKey: qk.sopDetail(scope, vars.canonicalSopId) });
      // Linking affects "discoverability" queries like Job Detail → Relevant SOPs.
      await qc.invalidateQueries({ queryKey: ['sopsForLink', scope.teamId, scope.shopId], exact: false });
    },
  });
}

export function useUnlinkSop(scope: Scope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { canonicalSopId: string; linkType: SopLinkType; linkKey: string }) => repo.unlinkSop(scope, input),
    onSuccess: async (_data, vars) => {
      await qc.invalidateQueries({ queryKey: qk.sopDetail(scope, vars.canonicalSopId) });
      await qc.invalidateQueries({ queryKey: ['sopsForLink', scope.teamId, scope.shopId], exact: false });
    },
  });
}


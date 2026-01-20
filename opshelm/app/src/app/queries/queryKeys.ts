import type { Scope } from '../../domain/types';

export const qk = {
  jobViews: (scope: Scope) => ['jobViews', scope.teamId, scope.shopId] as const,
  jobDetail: (scope: Scope, jobId: string) => ['jobDetail', scope.teamId, scope.shopId, jobId] as const,
  inbox: (scope: Scope, triageState: string) => ['inbox', scope.teamId, scope.shopId, triageState] as const,
  risks: (scope: Scope) => ['risks', scope.teamId, scope.shopId] as const,
  sops: (scope: Scope, filterKey: string) => ['sops', scope.teamId, scope.shopId, filterKey] as const,
  sopDetail: (scope: Scope, canonicalSopId: string) => ['sopDetail', scope.teamId, scope.shopId, canonicalSopId] as const,
  sopsForLink: (scope: Scope, key: string) => ['sopsForLink', scope.teamId, scope.shopId, key] as const,
};


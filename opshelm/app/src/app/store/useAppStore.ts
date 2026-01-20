import { create } from 'zustand';

import type { DueBucket, Membership, ProblemFlag, Role, Scope, Shop } from '../../domain/types';

export type UpdateType = 'progress' | 'blocked' | 'unblocked' | 'note' | 'status_change';

export type UpdateDraft = {
  jobId: string | null;
  updateType: UpdateType;
  note: string;
  dueBucket: DueBucket | null;
  problemFlags: ProblemFlag[];
};

type AppState = {
  scope: Scope;
  setScope: (scope: Scope) => void;

  // --- tenant/auth (multi-shop) ---
  tenantLoading: boolean;
  setTenantLoading: (tenantLoading: boolean) => void;

  memberships: Membership[];
  setMemberships: (memberships: Membership[]) => void;

  shopsById: Record<string, Shop>;
  upsertShop: (shop: Shop) => void;

  activeShopId: string | null;
  setActiveShopId: (shopId: string | null) => void;

  // Convenience for route guards / nav.
  getActiveRole: () => Role | null;

  adminMode: boolean;
  setAdminMode: (adminMode: boolean) => void;

  updateDraft: UpdateDraft;
  setUpdateDraft: (patch: Partial<UpdateDraft>) => void;
  resetUpdateDraft: () => void;
};

const defaultDraft: UpdateDraft = {
  jobId: null,
  updateType: 'progress',
  note: '',
  dueBucket: null,
  problemFlags: [],
};

export const useAppStore = create<AppState>((set, get) => ({
  // NOTE: A signed-in user must choose a real shop before entering the app.
  // We keep a stable demo teamId for now, but do not default to a demo shopId.
  scope: { teamId: 'team_demo', shopId: '__no_shop__' },
  setScope: (scope) => set({ scope }),

  tenantLoading: false,
  setTenantLoading: (tenantLoading) => set({ tenantLoading }),

  memberships: [],
  setMemberships: (memberships) => set({ memberships }),

  shopsById: {},
  upsertShop: (shop) => set((s) => ({ shopsById: { ...s.shopsById, [shop.id]: shop } })),

  activeShopId: null,
  setActiveShopId: (shopId) =>
    set((s) => {
      // Keep existing LocalRepo working: we map "team" to a stable demo team and "shop" to active shop id.
      // Until Firestore-backed jobs are wired, job/event data stays local and is simply partitioned by shopId.
      const nextShopId = shopId ?? '__no_shop__';
      try {
        if (shopId) localStorage.setItem('opshelm_activeShopId', shopId);
        else localStorage.removeItem('opshelm_activeShopId');
      } catch {
        // ignore
      }
      return { activeShopId: shopId, scope: { ...s.scope, shopId: nextShopId } };
    }),

  getActiveRole: (): Role | null => {
    const s = get();
    const shopId = s.activeShopId;
    if (!shopId) return null;
    return s.memberships.find((m) => m.shopId === shopId)?.role ?? null;
  },

  adminMode: false,
  setAdminMode: (adminMode) => set({ adminMode }),

  updateDraft: defaultDraft,
  setUpdateDraft: (patch) =>
    set((s) => ({
      updateDraft: { ...s.updateDraft, ...patch },
    })),
  resetUpdateDraft: () => set({ updateDraft: defaultDraft }),
}));


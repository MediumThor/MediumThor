import { useEffect } from 'react';

import { useAuth } from '../auth/AuthProvider';
import { getShop, listMembershipsForUser, upsertUserIdentity } from '../repo/tenant/firestoreTenantRepo';
import { useAppStore } from '../store/useAppStore';

export function TenantBootstrap() {
  const { user, loading: authLoading } = useAuth();
  const setTenantLoading = useAppStore((s) => s.setTenantLoading);
  const setMemberships = useAppStore((s) => s.setMemberships);
  const upsertShop = useAppStore((s) => s.upsertShop);
  const setActiveShopId = useAppStore((s) => s.setActiveShopId);

  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;

    async function run() {
      if (!user) {
        setTenantLoading(false);
        setMemberships([]);
        setActiveShopId(null);
        return;
      }

      setTenantLoading(true);
      try {
        await upsertUserIdentity({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        });

        const memberships = await listMembershipsForUser(user.uid);
        if (cancelled) return;
        // OpsHelm is single-shop for now (pilot constraint): a user should only belong to one shop.
        // If multiple are present for some reason, we pin to the earliest membership and ignore the rest.
        const pinned = memberships.length > 0 ? [memberships[memberships.length - 1]] : [];
        setMemberships(pinned);

        // Hydrate shops for display.
        for (const m of pinned) {
          const shop = await getShop(m.shopId);
          if (shop) upsertShop(shop);
        }

        // Active shop is stable (single-shop): if user has a membership, select it; otherwise onboarding.
        if (pinned.length === 1) setActiveShopId(pinned[0].shopId);
        else setActiveShopId(null);
      } catch (e) {
        // If tenant bootstrap fails, we MUST NOT fall back into a demo shop.
        // OpsHelm is shop-owned; a signed-in user must create or join a real shop.
        console.error('Tenant bootstrap failed:', e);
        if (cancelled) return;

        // Reset tenant state so onboarding can handle next steps (or show an error elsewhere).
        setMemberships([]);
        setActiveShopId(null);
      } finally {
        if (!cancelled) setTenantLoading(false);
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, setTenantLoading, setMemberships, upsertShop, setActiveShopId]);

  return null;
}


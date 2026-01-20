import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAppStore } from '../store/useAppStore';
import { LoadingState } from '../../shared/components/States';

export function RequireShop() {
  const activeShopId = useAppStore((s) => s.activeShopId);
  const memberships = useAppStore((s) => s.memberships);
  const tenantLoading = useAppStore((s) => s.tenantLoading);
  const location = useLocation();

  if (tenantLoading) return <LoadingState label="Loading shops…" />;

  // If there are no memberships, onboarding decides create/join.
  if (!activeShopId) {
    return <Navigate to="/onboarding" replace state={{ from: location.pathname + location.search, memberships: memberships.length }} />;
  }

  return <Outlet />;
}


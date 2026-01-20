import { Navigate } from 'react-router-dom';

import type { Role } from '../../domain/types';
import { useAppStore } from '../store/useAppStore';
import { EmptyState } from '../../shared/components/States';

export function RequireRole({ allow, children }: { allow: Role[]; children: React.ReactNode }) {
  const role = useAppStore((s) => s.getActiveRole());
  if (!role) return <Navigate to="/onboarding" replace />;
  if (allow.includes(role)) return children;
  return <EmptyState title="Not allowed" description="Ask an Owner/Lead for access." />;
}


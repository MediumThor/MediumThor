import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AppShellLayout } from '../layout/AppShellLayout';
import { RequireAuth } from './RequireAuth';
import { RequireRole } from './RequireRole';
import { RequireShop } from './RequireShop';
import { LoginRoute } from '../../features/auth/routes/LoginRoute';
import { AdminMembersRoute } from '../../features/admin/routes/AdminMembersRoute';
import { InboxRoute } from '../../features/inbox/routes/InboxRoute';
import { JobDetailRoute } from '../../features/jobs/routes/JobDetailRoute';
import { JobsRoute } from '../../features/jobs/routes/JobsRoute';
import { OnboardingRoute } from '../../features/onboarding/routes/OnboardingRoute';
import { RisksRoute } from '../../features/risks/routes/RisksRoute';
import { SopsRoute } from '../../features/sops/routes/SopsRoute';
import { TodayRoute } from '../../features/today/routes/TodayRoute';
import { UpdateRoute } from '../../features/update/routes/UpdateRoute';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />

        <Route element={<RequireAuth />}>
          <Route path="/onboarding" element={<OnboardingRoute />} />
          <Route path="/" element={<Navigate to="/today" replace />} />

          <Route element={<RequireShop />}>
            <Route element={<AppShellLayout />}>
              <Route path="/today" element={<TodayRoute />} />
              <Route path="/update" element={<UpdateRoute />} />
              <Route path="/risks" element={<RisksRoute />} />
              <Route path="/jobs" element={<JobsRoute />} />
              <Route path="/jobs/:jobId" element={<JobDetailRoute />} />
              <Route path="/inbox" element={<InboxRoute />} />
              <Route path="/sops" element={<SopsRoute />} />
              <Route
                path="/admin/members"
                element={
                  <RequireRole allow={['Owner', 'Lead']}>
                    <AdminMembersRoute />
                  </RequireRole>
                }
              />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/today" replace />} />
      </Routes>
    </BrowserRouter>
  );
}


import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { AuthProvider } from '../auth/AuthProvider';
import { AppThemeProvider } from './AppThemeProvider';
import { TenantBootstrap } from '../tenant/TenantBootstrap';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
});

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppThemeProvider>
          <TenantBootstrap />
          {children}
        </AppThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}


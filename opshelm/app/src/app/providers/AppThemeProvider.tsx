import { MantineProvider, localStorageColorSchemeManager } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import type { ReactNode } from 'react';

import { appTheme } from '../theme/theme';

const colorSchemeManager = localStorageColorSchemeManager({ key: 'mantine-color-scheme' });

export function AppThemeProvider({ children }: { children: ReactNode }) {
  return (
    <MantineProvider theme={appTheme} defaultColorScheme="auto" colorSchemeManager={colorSchemeManager}>
      <Notifications position="top-right" />
      {children}
    </MantineProvider>
  );
}


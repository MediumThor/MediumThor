import { createTheme } from '@mantine/core';

// Premium, iOS-like theme tuned for mobile/tablet-first layouts.
export const appTheme = createTheme({
  primaryColor: 'iosBlue',
  defaultRadius: 'xl',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  headings: {
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    fontWeight: '650',
  },

  // Tuned palettes for premium light/dark surfaces.
  colors: {
    // iOS-ish system blue (10 shades, light -> dark).
    iosBlue: [
      '#e7f2ff',
      '#cfe5ff',
      '#a0cbff',
      '#6db0ff',
      '#3c95ff',
      '#0a84ff',
      '#006ee6',
      '#005bbf',
      '#004999',
      '#003673',
    ],
    // Slate-like grays for clean, confident UI (10 shades, light -> dark).
    gray: [
      '#f8fafc',
      '#f1f5f9',
      '#e2e8f0',
      '#cbd5e1',
      '#94a3b8',
      '#64748b',
      '#475569',
      '#334155',
      '#1e293b',
      '#0f172a',
    ],
    // Premium dark ramp (10 shades, light -> deep).
    dark: [
      '#cfd4dd',
      '#b5bcc8',
      '#97a0af',
      '#788295',
      '#5b6476',
      '#3f4757',
      '#2f3644',
      '#222834',
      '#171b23',
      '#0d0f14',
    ],
  },

  shadows: {
    xs: '0 1px 0 rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.06)',
    sm: '0 1px 0 rgba(0, 0, 0, 0.04), 0 6px 18px rgba(0, 0, 0, 0.08)',
    md: '0 1px 0 rgba(0, 0, 0, 0.04), 0 10px 28px rgba(0, 0, 0, 0.12)',
    lg: '0 1px 0 rgba(0, 0, 0, 0.04), 0 18px 44px rgba(0, 0, 0, 0.16)',
    xl: '0 1px 0 rgba(0, 0, 0, 0.04), 0 24px 60px rgba(0, 0, 0, 0.18)',
  },

  components: {
    Button: {
      defaultProps: {
        radius: 'xl',
        size: 'md',
      },
      styles: {
        root: {
          height: 44,
          paddingInline: 16,
          fontWeight: 650,
          letterSpacing: '-0.01em',
        },
      },
    },
    ActionIcon: {
      defaultProps: {
        radius: 'xl',
        variant: 'subtle',
        size: 'lg',
      },
      styles: {
        root: {
          height: 40,
          width: 40,
        },
      },
    },
    Paper: {
      defaultProps: {
        radius: 'xl',
      },
    },
    Card: {
      defaultProps: {
        radius: 'xl',
        shadow: 'xs',
        padding: 'md',
      },
    },
    Drawer: {
      defaultProps: {
        radius: 'xl',
        padding: 'md',
      },
    },
    Modal: {
      defaultProps: {
        radius: 'xl',
      },
    },
    TextInput: {
      defaultProps: {
        radius: 'lg',
        size: 'md',
      },
    },
    Select: {
      defaultProps: {
        radius: 'lg',
        size: 'md',
      },
    },
    MultiSelect: {
      defaultProps: {
        radius: 'lg',
        size: 'md',
      },
    },
    Badge: {
      defaultProps: {
        radius: 'xl',
      },
      styles: {
        root: {
          fontWeight: 650,
          letterSpacing: '-0.01em',
        },
      },
    },
    NavLink: {
      defaultProps: {
        radius: 'lg',
      },
    },
    Tabs: {
      defaultProps: {
        radius: 'xl',
      },
    },
    SegmentedControl: {
      defaultProps: {
        radius: 'xl',
      },
    },
  },
});


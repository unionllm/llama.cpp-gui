import { createTheme } from '@mui/material/styles';

// ========== Modern Clean Design System ==========

const accent = '#0d9373';
const accentHover = '#0a7559';
const accentLight = 'rgba(13, 147, 115, 0.12)';
const accentLightHover = 'rgba(13, 147, 115, 0.18)';

const fontStack = [
  '-apple-system',
  'BlinkMacSystemFont',
  '"Segoe UI"',
  'Roboto',
  '"Helvetica Neue"',
  'Arial',
  '"Noto Sans"',
  '"Microsoft YaHei"',
  'sans-serif',
  '"Apple Color Emoji"',
  '"Segoe UI Emoji"',
].join(',');

export const monoFontStack = [
  '"SF Mono"',
  '"Fira Code"',
  '"Source Code Pro"',
  'Consolas',
  '"Courier New"',
  'monospace',
].join(',');

// Dark palette
const darkPalette = {
  mode: 'dark' as const,
  background: {
    default: '#0f0f0f',
    paper: '#1a1a1a',
  },
  text: {
    primary: '#ececec',
    secondary: '#8e8e8e',
    disabled: '#666666',
  },
  divider: 'rgba(255, 255, 255, 0.08)',
  primary: {
    main: accent,
    light: '#14b8a6',
    dark: accentHover,
    contrastText: '#ffffff',
  },
  secondary: {
    main: '#3b82f6',
    light: '#60a5fa',
    dark: '#2563eb',
    contrastText: '#ffffff',
  },
  error: { main: '#ef4444', light: '#f87171', dark: '#dc2626', contrastText: '#fff' },
  warning: { main: '#f59e0b', light: '#fbbf24', dark: '#d97706', contrastText: '#000' },
  success: { main: '#10b981', light: '#34d399', dark: '#059669', contrastText: '#fff' },
  info: { main: '#3b82f6', light: '#60a5fa', dark: '#2563eb', contrastText: '#fff' },
  action: {
    active: accent,
    hover: 'rgba(255, 255, 255, 0.06)',
    selected: accentLight,
    disabledBackground: 'rgba(255, 255, 255, 0.04)',
    disabled: 'rgba(255, 255, 255, 0.2)',
  },
};

// Light palette
const lightPalette = {
  mode: 'light' as const,
  background: {
    default: '#ffffff',
    paper: '#f9f9f9',
  },
  text: {
    primary: '#1a1a1a',
    secondary: '#6b6b6b',
    disabled: '#9ca3af',
  },
  divider: 'rgba(0, 0, 0, 0.08)',
  primary: {
    main: accent,
    light: '#14b8a6',
    dark: accentHover,
    contrastText: '#ffffff',
  },
  secondary: {
    main: '#3b82f6',
    light: '#60a5fa',
    dark: '#2563eb',
    contrastText: '#ffffff',
  },
  error: { main: '#ef4444', light: '#f87171', dark: '#dc2626', contrastText: '#fff' },
  warning: { main: '#f59e0b', light: '#fbbf24', dark: '#d97706', contrastText: '#000' },
  success: { main: '#10b981', light: '#34d399', dark: '#059669', contrastText: '#fff' },
  info: { main: '#3b82f6', light: '#60a5fa', dark: '#2563eb', contrastText: '#fff' },
  action: {
    active: accent,
    hover: 'rgba(0, 0, 0, 0.04)',
    selected: accentLight,
    disabledBackground: 'rgba(0, 0, 0, 0.04)',
    disabled: 'rgba(0, 0, 0, 0.26)',
  },
};

const componentOverrides = (mode: 'light' | 'dark') => {
  const isDark = mode === 'dark';
  const scrollbarThumb = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)';
  const scrollbarThumbHover = isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)';
  const scrollbarTrack = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';

  return {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          fontFamily: fontStack,
          backgroundColor: isDark ? '#0f0f0f' : '#ffffff',
          color: isDark ? '#ececec' : '#1a1a1a',
          '&::-webkit-scrollbar': { width: 8, height: 8 },
          '&::-webkit-scrollbar-track': { background: scrollbarTrack, borderRadius: 4 },
          '&::-webkit-scrollbar-thumb': { background: scrollbarThumb, borderRadius: 4 },
          '&::-webkit-scrollbar-thumb:hover': { background: scrollbarThumbHover },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: isDark ? '#1a1a1a' : '#f9f9f9',
          border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
          borderRadius: 12,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: isDark ? '#1a1a1a' : '#f9f9f9',
          border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
          borderRadius: 12,
          boxShadow: 'none',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none' as const,
          fontFamily: fontStack,
          fontWeight: 500,
          fontSize: 14,
          borderRadius: 8,
          transition: 'all 150ms ease',
        },
        contained: {
          boxShadow: 'none',
          '&:hover': {
            boxShadow: 'none',
            filter: 'brightness(1.1)',
          },
        },
        outlined: {
          borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)',
          '&:hover': {
            borderColor: isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)',
            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          transition: 'all 150ms ease',
          '&:hover': {
            backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
          },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 10,
            fontFamily: fontStack,
            '& fieldset': {
              borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.12)',
              borderWidth: 1,
            },
            '&:hover fieldset': {
              borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.25)',
            },
            '&.Mui-focused fieldset': {
              borderColor: accent,
              borderWidth: 1,
              boxShadow: `0 0 0 3px ${accentLight}`,
            },
          },
          '& .MuiInputBase-input': {
            fontFamily: fontStack,
          },
          '& .MuiInputLabel-root': {
            color: isDark ? '#8e8e8e' : '#6b6b6b',
          },
          '& .MuiInputLabel-root.Mui-focused': {
            color: accent,
          },
        },
      },
    },
    MuiInputBase: {
      styleOverrides: {
        root: {
          fontFamily: fontStack,
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.12)',
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.25)',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: accent,
            boxShadow: `0 0 0 3px ${accentLight}`,
          },
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: isDark ? '#1a1a1a' : '#ffffff',
          border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
          borderRadius: 10,
          boxShadow: isDark
            ? '0 8px 32px rgba(0,0,0,0.4)'
            : '0 8px 32px rgba(0,0,0,0.1)',
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontFamily: fontStack,
          fontSize: 14,
          borderRadius: 6,
          margin: '2px 6px',
          '&:hover': {
            backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
          },
          '&.Mui-selected': {
            backgroundColor: accentLight,
            '&:hover': {
              backgroundColor: accentLightHover,
            },
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundColor: isDark ? '#1a1a1a' : '#ffffff',
          border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
          borderRadius: 16,
          boxShadow: isDark
            ? '0 24px 48px rgba(0,0,0,0.5)'
            : '0 24px 48px rgba(0,0,0,0.15)',
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontFamily: fontStack,
          fontWeight: 600,
          fontSize: 16,
          borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
          padding: '16px 24px',
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
          borderRadius: 4,
        },
        bar: {
          backgroundColor: accent,
          borderRadius: 4,
        },
      },
    },
    MuiSlider: {
      styleOverrides: {
        root: { color: accent },
        track: { borderRadius: 2 },
        thumb: {
          '&:hover': { boxShadow: `0 0 0 8px ${accentLight}` },
        },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        switchBase: {
          '&.Mui-checked': {
            color: accent,
            '& + .MuiSwitch-track': {
              backgroundColor: accent,
              opacity: 0.5,
            },
          },
        },
        track: {
          backgroundColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)',
          borderRadius: 10,
        },
      },
    },
    MuiAccordion: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: isDark ? '#1a1a1a' : '#f9f9f9',
          border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
          borderRadius: '12px !important',
          '&:before': { display: 'none' },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontFamily: fontStack,
          fontSize: 12,
          fontWeight: 500,
          borderRadius: 6,
          '&.MuiChip-colorPrimary': {
            backgroundColor: accentLight,
            color: accent,
            borderColor: 'transparent',
          },
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: isDark ? '#2a2a2a' : '#1a1a1a',
          color: '#ececec',
          fontFamily: fontStack,
          fontSize: 12,
          borderRadius: 8,
          padding: '6px 12px',
          boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          fontFamily: fontStack,
          textTransform: 'none' as const,
          fontWeight: 500,
          fontSize: 14,
          '&.Mui-selected': {
            color: accent,
          },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: {
          backgroundColor: accent,
          height: 2,
          borderRadius: 1,
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          '&.Mui-selected': {
            backgroundColor: accentLight,
            '&:hover': {
              backgroundColor: accentLightHover,
            },
          },
          '&:hover': {
            backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
          },
        },
      },
    },
    MuiCircularProgress: {
      styleOverrides: {
        root: { color: accent },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          fontFamily: fontStack,
          fontSize: 14,
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          fontFamily: fontStack,
          fontSize: 14,
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
        },
        head: {
          fontWeight: 600,
          color: isDark ? '#ececec' : '#1a1a1a',
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          fontFamily: fontStack,
          textTransform: 'none' as const,
          borderRadius: 8,
          '&.Mui-selected': {
            backgroundColor: accentLight,
            color: accent,
          },
        },
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
        },
      },
    },
  };
};

const typography = {
  fontFamily: fontStack,
  h1: { fontWeight: 600, fontSize: '2rem', lineHeight: 1.3, letterSpacing: '-0.02em' },
  h2: { fontWeight: 600, fontSize: '1.5rem', lineHeight: 1.35, letterSpacing: '-0.01em' },
  h3: { fontWeight: 600, fontSize: '1.25rem', lineHeight: 1.4, letterSpacing: '-0.01em' },
  h4: { fontWeight: 600, fontSize: '1.125rem', lineHeight: 1.4 },
  h5: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.4 },
  h6: { fontWeight: 600, fontSize: '0.875rem', lineHeight: 1.4 },
  body1: { fontSize: 14, lineHeight: 1.6 },
  body2: { fontSize: 13, lineHeight: 1.5 },
  caption: { fontSize: 12, lineHeight: 1.5, letterSpacing: '0.01em' },
  button: { fontWeight: 500, fontSize: 14, textTransform: 'none' as const },
};

export const lightTheme = createTheme({
  palette: lightPalette,
  typography,
  shape: { borderRadius: 12 },
  components: componentOverrides('light'),
});

export const darkTheme = createTheme({
  palette: darkPalette,
  typography,
  shape: { borderRadius: 12 },
  components: componentOverrides('dark'),
});

export { matrixTheme, matrixStyles } from './matrixTheme';
export { matrixMonoFontStack } from './matrixTheme';

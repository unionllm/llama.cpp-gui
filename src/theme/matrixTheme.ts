import { createTheme } from '@mui/material/styles';

// ========== Matrix Hacker Theme ==========
// Inspired by The Matrix films, but refined for actual desktop UX.
// Key principle: Atmosphere without sacrificing readability.

const matrixGreen = '#00e676';        // Primary green (softer than #00FF41)
const matrixGreenDim = '#00c853';     // Secondary / hover green
const matrixGreenDark = '#009624';    // Dark green for backgrounds
const matrixGreenGlow = 'rgba(0, 230, 118, 0.15)';
const matrixGreenGlowStrong = 'rgba(0, 230, 118, 0.3)';
const matrixBg = '#050505';           // Very dark, not pure black (reduces eye strain)
const matrixSurface = '#0a0a0a';      // Elevated surfaces
const matrixSurfaceHover = '#0f0f0f';
const matrixBorder = 'rgba(0, 230, 118, 0.12)';
const matrixBorderHover = 'rgba(0, 230, 118, 0.35)';

const matrixFontStack = [
  '"JetBrains Mono"',
  '"Fira Code"',
  '"Source Code Pro"',
  '"SF Mono"',
  'Consolas',
  '"Courier New"',
  '"Microsoft YaHei"',
  'monospace',
].join(',');

export const matrixMonoFontStack = [
  '"JetBrains Mono"',
  '"Fira Code"',
  '"Source Code Pro"',
  '"SF Mono"',
  'Consolas',
  '"Courier New"',
  'monospace',
].join(',');

const matrixPalette = {
  mode: 'dark' as const,
  background: {
    default: matrixBg,
    paper: matrixSurface,
  },
  text: {
    primary: matrixGreen,
    secondary: 'rgba(0, 230, 118, 0.7)',
    disabled: 'rgba(0, 230, 118, 0.35)',
  },
  divider: matrixBorder,
  primary: {
    main: matrixGreen,
    light: '#69f0ae',
    dark: matrixGreenDim,
    contrastText: '#000000',
  },
  secondary: {
    main: matrixGreenDim,
    light: matrixGreen,
    dark: matrixGreenDark,
    contrastText: '#000000',
  },
  error: { main: '#ff5252', light: '#ff867f', dark: '#c50e29', contrastText: '#000' },
  warning: { main: '#ffd740', light: '#ffff74', dark: '#c6a700', contrastText: '#000' },
  success: { main: matrixGreen, light: '#69f0ae', dark: matrixGreenDim, contrastText: '#000' },
  info: { main: '#40c4ff', light: '#82b1ff', dark: '#0091ea', contrastText: '#000' },
  action: {
    active: matrixGreen,
    hover: 'rgba(0, 230, 118, 0.07)',
    selected: 'rgba(0, 230, 118, 0.12)',
    disabledBackground: 'rgba(0, 230, 118, 0.04)',
    disabled: 'rgba(0, 230, 118, 0.25)',
  },
};

const matrixComponents = {
  MuiCssBaseline: {
    styleOverrides: {
      body: {
        fontFamily: matrixFontStack,
        backgroundColor: matrixBg,
        color: matrixGreen,
        '&::-webkit-scrollbar': { width: 6, height: 6 },
        '&::-webkit-scrollbar-track': { background: matrixBg },
        '&::-webkit-scrollbar-thumb': { background: matrixGreenDark, borderRadius: 3 },
        '&::-webkit-scrollbar-thumb:hover': { background: matrixGreenDim },
      },
    },
  },
  MuiPaper: {
    styleOverrides: {
      root: {
        backgroundImage: 'none',
        backgroundColor: matrixSurface,
        border: `1px solid ${matrixBorder}`,
        borderRadius: 8,
        boxShadow: `0 0 12px ${matrixGreenGlow}`,
      },
    },
  },
  MuiCard: {
    styleOverrides: {
      root: {
        backgroundImage: 'none',
        backgroundColor: matrixSurface,
        border: `1px solid ${matrixBorder}`,
        borderRadius: 8,
        boxShadow: `0 0 8px ${matrixGreenGlow}`,
      },
    },
  },
  MuiButton: {
    styleOverrides: {
      root: {
        textTransform: 'none' as const,
        fontFamily: matrixFontStack,
        fontWeight: 500,
        fontSize: 13,
        borderRadius: 6,
        letterSpacing: '0.02em',
        transition: 'all 0.2s ease',
        border: `1px solid ${matrixBorder}`,
        '&:hover': {
          borderColor: matrixBorderHover,
          boxShadow: `0 0 12px ${matrixGreenGlowStrong}, inset 0 0 8px ${matrixGreenGlow}`,
        },
      },
      contained: {
        backgroundColor: 'rgba(0, 230, 118, 0.12)',
        color: matrixGreen,
        border: `1px solid ${matrixGreenDim}`,
        '&:hover': {
          backgroundColor: 'rgba(0, 230, 118, 0.2)',
          boxShadow: `0 0 16px ${matrixGreenGlowStrong}, inset 0 0 10px ${matrixGreenGlow}`,
        },
      },
      outlined: {
        borderColor: matrixGreenDim,
        color: matrixGreen,
        '&:hover': {
          borderColor: matrixGreen,
          backgroundColor: 'rgba(0, 230, 118, 0.05)',
          boxShadow: `0 0 12px ${matrixGreenGlow}`,
        },
      },
      text: {
        border: '1px solid transparent',
        color: matrixGreenDim,
        '&:hover': {
          border: `1px solid ${matrixBorder}`,
          color: matrixGreen,
          backgroundColor: 'rgba(0, 230, 118, 0.05)',
        },
      },
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: {
        borderRadius: 6,
        color: matrixGreenDim,
        transition: 'all 0.2s ease',
        '&:hover': {
          color: matrixGreen,
          backgroundColor: 'rgba(0, 230, 118, 0.08)',
          boxShadow: `0 0 8px ${matrixGreenGlow}`,
        },
      },
    },
  },
  MuiTextField: {
    styleOverrides: {
      root: {
        '& .MuiOutlinedInput-root': {
          borderRadius: 8,
          fontFamily: matrixFontStack,
          color: matrixGreen,
          '& fieldset': { borderColor: matrixBorder },
          '&:hover fieldset': { borderColor: matrixBorderHover },
          '&.Mui-focused fieldset': {
            borderColor: matrixGreen,
            boxShadow: `0 0 10px ${matrixGreenGlowStrong}`,
          },
        },
        '& .MuiInputBase-input': {
          color: matrixGreen,
          fontFamily: matrixFontStack,
          caretColor: matrixGreen,
        },
        '& .MuiInputLabel-root': { color: matrixGreenDim },
        '& .MuiInputLabel-root.Mui-focused': { color: matrixGreen },
      },
    },
  },
  MuiInputBase: {
    styleOverrides: {
      root: {
        color: matrixGreen,
        fontFamily: matrixFontStack,
        caretColor: matrixGreen,
      },
    },
  },
  MuiSelect: {
    styleOverrides: {
      root: {
        color: matrixGreen,
        '& .MuiOutlinedInput-notchedOutline': { borderColor: matrixBorder },
        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: matrixBorderHover },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: matrixGreen },
      },
      icon: { color: matrixGreenDim },
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: {
        color: matrixGreen,
        fontFamily: matrixFontStack,
        fontSize: 13,
        '&:hover': { backgroundColor: 'rgba(0, 230, 118, 0.08)' },
        '&.Mui-selected': {
          backgroundColor: 'rgba(0, 230, 118, 0.12)',
          '&:hover': { backgroundColor: 'rgba(0, 230, 118, 0.18)' },
        },
      },
    },
  },
  MuiMenu: {
    styleOverrides: {
      paper: {
        backgroundColor: matrixSurface,
        border: `1px solid ${matrixBorder}`,
        boxShadow: `0 0 20px ${matrixGreenGlowStrong}`,
      },
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: {
        backgroundColor: matrixBg,
        border: `1px solid ${matrixBorder}`,
        boxShadow: `0 0 30px ${matrixGreenGlowStrong}`,
      },
    },
  },
  MuiDialogTitle: {
    styleOverrides: {
      root: {
        color: matrixGreen,
        fontFamily: matrixFontStack,
        borderBottom: `1px solid ${matrixBorder}`,
        fontSize: 14,
        letterSpacing: '0.05em',
      },
    },
  },
  MuiLinearProgress: {
    styleOverrides: {
      root: {
        backgroundColor: 'rgba(0, 230, 118, 0.08)',
        borderRadius: 4,
      },
      bar: {
        backgroundColor: matrixGreen,
        boxShadow: `0 0 6px ${matrixGreen}`,
      },
    },
  },
  MuiSlider: {
    styleOverrides: {
      root: { color: matrixGreen },
      track: { boxShadow: `0 0 4px ${matrixGreen}` },
      thumb: {
        boxShadow: `0 0 8px ${matrixGreen}`,
        '&:hover': { boxShadow: `0 0 14px ${matrixGreen}` },
      },
    },
  },
  MuiSwitch: {
    styleOverrides: {
      switchBase: {
        '&.Mui-checked': {
          color: matrixGreen,
          '& + .MuiSwitch-track': {
            backgroundColor: matrixGreenDark,
            opacity: 0.6,
          },
        },
      },
      track: { backgroundColor: 'rgba(0, 230, 118, 0.2)' },
    },
  },
  MuiAccordion: {
    styleOverrides: {
      root: {
        backgroundImage: 'none',
        backgroundColor: matrixSurface,
        border: `1px solid ${matrixBorder}`,
        '&:before': { backgroundColor: matrixBorder },
      },
    },
  },
  MuiChip: {
    styleOverrides: {
      root: {
        color: matrixGreen,
        borderColor: matrixBorder,
        fontFamily: matrixFontStack,
        fontSize: 12,
        '&.MuiChip-colorPrimary': {
          backgroundColor: 'rgba(0, 230, 118, 0.12)',
          borderColor: matrixGreenDim,
        },
      },
      icon: { color: matrixGreenDim },
    },
  },
  MuiTooltip: {
    styleOverrides: {
      tooltip: {
        backgroundColor: matrixBg,
        border: `1px solid ${matrixBorder}`,
        color: matrixGreen,
        fontFamily: matrixFontStack,
        fontSize: 12,
        boxShadow: `0 0 12px ${matrixGreenGlow}`,
      },
    },
  },
  MuiTab: {
    styleOverrides: {
      root: {
        color: matrixGreenDim,
        fontFamily: matrixFontStack,
        textTransform: 'none' as const,
        fontSize: 13,
        '&.Mui-selected': { color: matrixGreen },
      },
    },
  },
  MuiTabs: {
    styleOverrides: {
      indicator: {
        backgroundColor: matrixGreen,
        boxShadow: `0 0 6px ${matrixGreen}`,
      },
    },
  },
  MuiListItemButton: {
    styleOverrides: {
      root: {
        '&.Mui-selected': {
          backgroundColor: 'rgba(0, 230, 118, 0.12)',
        },
        '&:hover': {
          backgroundColor: 'rgba(0, 230, 118, 0.06)',
        },
      },
    },
  },
  MuiCircularProgress: {
    styleOverrides: {
      root: { color: matrixGreen },
      circle: { filter: `drop-shadow(0 0 3px ${matrixGreen})` },
    },
  },
  MuiAlert: {
    styleOverrides: {
      root: {
        backgroundColor: 'rgba(0, 230, 118, 0.06)',
        border: `1px solid ${matrixBorder}`,
        color: matrixGreen,
        fontFamily: matrixFontStack,
        fontSize: 13,
      },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: {
        color: matrixGreen,
        borderColor: matrixBorder,
        fontFamily: matrixFontStack,
        fontSize: 13,
      },
      head: { color: matrixGreen, fontWeight: 700 },
    },
  },
  MuiToggleButton: {
    styleOverrides: {
      root: {
        fontFamily: matrixFontStack,
        textTransform: 'none' as const,
        borderRadius: 6,
        '&.Mui-selected': {
          backgroundColor: 'rgba(0, 230, 118, 0.15)',
          color: matrixGreen,
          borderColor: matrixGreenDim,
        },
      },
    },
  },
  MuiDivider: {
    styleOverrides: {
      root: { borderColor: matrixBorder },
    },
  },
  MuiTypography: {
    styleOverrides: {
      root: {
        fontFamily: matrixFontStack,
      },
    },
  },
};

const matrixTypography = {
  fontFamily: matrixFontStack,
  h1: { fontWeight: 700, color: matrixGreen, fontSize: '1.75rem', letterSpacing: '0.02em' },
  h2: { fontWeight: 700, color: matrixGreen, fontSize: '1.5rem', letterSpacing: '0.02em' },
  h3: { fontWeight: 600, color: matrixGreen, fontSize: '1.25rem', letterSpacing: '0.01em' },
  h4: { fontWeight: 600, color: matrixGreen, fontSize: '1.1rem' },
  h5: { fontWeight: 600, color: matrixGreen, fontSize: '1rem' },
  h6: { fontWeight: 600, color: matrixGreen, fontSize: '0.9rem' },
  body1: { fontSize: 13, lineHeight: 1.6, letterSpacing: '0.01em' },
  body2: { fontSize: 12, lineHeight: 1.5, letterSpacing: '0.01em' },
  caption: { fontSize: 11, lineHeight: 1.5, letterSpacing: '0.02em' },
  button: { fontWeight: 500, fontSize: 13, textTransform: 'none' as const, letterSpacing: '0.02em' },
};

export const matrixTheme = createTheme({
  palette: matrixPalette,
  typography: matrixTypography,
  shape: { borderRadius: 8 },
  components: matrixComponents,
});

// Helper hooks/constants for Matrix-specific styling outside MUI theme
export const matrixStyles = {
  green: matrixGreen,
  greenDim: matrixGreenDim,
  greenDark: matrixGreenDark,
  greenGlow: matrixGreenGlow,
  greenGlowStrong: matrixGreenGlowStrong,
  bg: matrixBg,
  surface: matrixSurface,
  surfaceHover: matrixSurfaceHover,
  border: matrixBorder,
  borderHover: matrixBorderHover,
  fontStack: matrixFontStack,
};

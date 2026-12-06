import { createTheme } from '@mui/material/styles';

export const createAccessibleTheme = ({ fontScale = 1, highContrast = false }) =>
  createTheme({
    palette: highContrast
      ? {
          mode: 'light',
          primary: { main: '#000000', contrastText: '#ffffff' },
          secondary: { main: '#003d4d', contrastText: '#ffffff' },
          error: { main: '#b00020' },
          warning: { main: '#8a4b00' },
          success: { main: '#005c2e' },
          background: { default: '#ffffff', paper: '#ffffff' },
          text: { primary: '#000000', secondary: '#1a1a1a' },
        }
      : {
          mode: 'light',
          primary: {
            main: '#0f5c6e',
            light: '#297e91',
            dark: '#093e4a',
            contrastText: '#ffffff',
          },
          secondary: {
            main: '#1d4ed8',
            contrastText: '#ffffff',
          },
          success: { main: '#15803d' },
          warning: { main: '#b45309' },
          error: { main: '#b91c1c' },
          background: {
            default: '#f4f8f9',
            paper: '#ffffff',
          },
          text: {
            primary: '#0f172a',
            secondary: '#334155',
          },
        },
    typography: {
      fontFamily: '"Inter", "Segoe UI", "Roboto", "Helvetica", "Arial", sans-serif',
      htmlFontSize: 16 / fontScale,
      fontSize: Math.round(16 * fontScale),
      h4: { fontWeight: 700, letterSpacing: '-0.01em' },
      h5: { fontWeight: 700 },
      h6: { fontWeight: 700 },
      button: {
        textTransform: 'none',
        fontWeight: 600,
        fontSize: `${1 * fontScale}rem`,
      },
    },
    shape: {
      borderRadius: 12,
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            minHeight: 46, // Área táctil accesible (NFR-USAB-1)
            paddingLeft: 18,
            paddingRight: 18,
            ...(highContrast ? { border: '2px solid #000000' } : {}),
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            minWidth: 44,
            minHeight: 44,
          },
        },
      },
      MuiTextField: {
        defaultProps: {
          variant: 'outlined',
          fullWidth: true,
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            border: highContrast ? '2px solid #000000' : '1px solid #d9e6ea',
            boxShadow: highContrast
              ? 'none'
              : '0 2px 10px rgba(15, 23, 42, 0.04)',
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          head: {
            fontWeight: 700,
            backgroundColor: highContrast ? '#e5e7eb' : '#eef6f8',
            color: highContrast ? '#000000' : '#0f3d4a',
          },
        },
      },
    },
  });

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { createAccessibleTheme } from '../theme';

const AccessibilityContext = createContext(null);

export const AccessibilityProvider = ({ children }) => {
  const [fontScale, setFontScale] = useState(() => {
    const saved = localStorage.getItem('cuidarte_font_scale');
    return saved ? parseFloat(saved) : 1;
  });

  const [highContrast, setHighContrast] = useState(() => {
    return localStorage.getItem('cuidarte_high_contrast') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('cuidarte_font_scale', String(fontScale));
    document.documentElement.style.fontSize = `${16 * fontScale}px`;
  }, [fontScale]);

  useEffect(() => {
    localStorage.setItem('cuidarte_high_contrast', String(highContrast));
    document.body.classList.toggle('high-contrast-mode', highContrast);
  }, [highContrast]);

  const theme = useMemo(
    () => createAccessibleTheme({ fontScale, highContrast }),
    [fontScale, highContrast]
  );

  const value = useMemo(
    () => ({
      fontScale,
      setFontScale,
      highContrast,
      toggleHighContrast: () => setHighContrast((prev) => !prev),
    }),
    [fontScale, highContrast]
  );

  return (
    <AccessibilityContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </AccessibilityContext.Provider>
  );
};

export const useAccessibility = () => {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error('useAccessibility debe usarse dentro de AccessibilityProvider');
  return ctx;
};

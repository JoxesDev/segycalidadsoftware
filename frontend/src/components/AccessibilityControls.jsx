import React from 'react';
import { Box, Button, Tooltip } from '@mui/material';
import ContrastRoundedIcon from '@mui/icons-material/ContrastRounded';
import { useAccessibility } from '../context/AccessibilityContext';

const FONT_OPTIONS = [
  { scale: 1, label: 'A', title: 'Texto normal', aria: 'Tamaño de texto normal', minWidth: 42 },
  { scale: 1.125, label: 'A+', title: 'Texto grande', aria: 'Tamaño de texto grande', minWidth: 42 },
  { scale: 1.25, label: 'A++', title: 'Texto muy grande', aria: 'Tamaño de texto muy grande', minWidth: 46 },
];

export default function AccessibilityControls() {
  const { fontScale, setFontScale, highContrast, toggleHighContrast } = useAccessibility();

  return (
    <Box
      role="region"
      aria-label="Controles de accesibilidad visual"
      className="flex items-center gap-1.5 flex-wrap"
    >
      {FONT_OPTIONS.map((opt) => (
        <Tooltip key={opt.label} title={opt.title}>
          <Button
            size="small"
            variant={fontScale === opt.scale ? 'contained' : 'outlined'}
            onClick={() => setFontScale(opt.scale)}
            aria-label={opt.aria}
            sx={{ minWidth: opt.minWidth, px: 1.2, minHeight: 38 }}
          >
            {opt.label}
          </Button>
        </Tooltip>
      ))}
      <Tooltip title="Activar o desactivar modo alto contraste">
        <Button
          size="small"
          variant={highContrast ? 'contained' : 'outlined'}
          onClick={toggleHighContrast}
          startIcon={<ContrastRoundedIcon />}
          aria-pressed={highContrast}
          sx={{ minHeight: 38 }}
        >
          Contraste
        </Button>
      </Tooltip>
    </Box>
  );
}

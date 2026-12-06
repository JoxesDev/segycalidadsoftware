import React, { useState } from 'react';
import { Alert, AlertTitle, Collapse, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';

export default function HelpBanner({ title = 'Guía rápida', children }) {
  const [open, setOpen] = useState(true);

  return (
    <Collapse in={open}>
      <Alert
        severity="info"
        icon={<HelpOutlineRoundedIcon fontSize="inherit" />}
        sx={{ mb: 3, borderRadius: 2.5, border: '1px solid #bae6fd' }}
        action={
          <IconButton
            aria-label="Ocultar guía rápida"
            color="inherit"
            size="small"
            onClick={() => setOpen(false)}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        }
      >
        <AlertTitle sx={{ fontWeight: 700 }}>{title}</AlertTitle>
        {children}
      </Alert>
    </Collapse>
  );
}

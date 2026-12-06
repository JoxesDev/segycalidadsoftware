import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import axiosClient from '../api/axiosClient';
import { downloadMedicalDocument } from '../utils/downloadDocument';
import { extractApiError, formatBytes } from '../utils/formatters';

export default function DocumentPreviewModal({ doc, open, onClose }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let createdUrl = null;

    const loadPreview = async () => {
      if (!open || !doc) return;
      setLoading(true);
      setError('');
      setBlobUrl(null);
      try {
        const response = await axiosClient.get(`/documentos/${doc.id}/descargar?inline=true`, {
          responseType: 'blob',
        });
        if (!active) return;
        const mime = doc.mime_type || response.headers['content-type'] || 'application/octet-stream';
        const blob = new Blob([response.data], { type: mime });
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      } catch (err) {
        if (active) setError(extractApiError(err, 'No se pudo cargar la vista previa del documento.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPreview();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [doc, open]);

  const handleDownload = async () => {
    if (!doc) return;
    try {
      await downloadMedicalDocument(doc);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo descargar el documento.'));
    }
  };

  const isPdf = doc?.mime_type === 'application/pdf' || doc?.extension === 'PDF';
  const isImage = doc?.mime_type?.startsWith('image/');

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      aria-labelledby="preview-doc-title"
    >
      <DialogTitle id="preview-doc-title" className="flex items-center justify-between gap-2">
        <Box className="flex items-center gap-2 min-w-0">
          <DescriptionRoundedIcon color="primary" />
          <Typography variant="h6" noWrap>
            {doc?.nombre_original || 'Documento clínico'}
          </Typography>
        </Box>
        {doc?.tamano_bytes ? (
          <Typography variant="body2" color="text.secondary">
            {formatBytes(doc.tamano_bytes)}
          </Typography>
        ) : null}
      </DialogTitle>

      <DialogContent dividers sx={{ minHeight: 420 }}>
        {loading && (
          <Box className="flex flex-col items-center justify-center py-16 gap-3">
            <CircularProgress />
            <Typography>Descifrando y cargando documento de forma segura...</Typography>
          </Box>
        )}

        {error && <Alert severity="error">{error}</Alert>}

        {!loading && !error && blobUrl && (
          <>
            {isPdf && (
              <iframe
                title={`Vista previa de ${doc?.nombre_original}`}
                src={blobUrl}
                className="w-full h-[520px] rounded border border-slate-200"
              />
            )}
            {isImage && (
              <Box className="flex justify-center">
                <img
                  src={blobUrl}
                  alt={doc?.nombre_original}
                  className="max-h-[520px] rounded border border-slate-200 object-contain"
                />
              </Box>
            )}
            {!isPdf && !isImage && (
              <Alert severity="info">
                Este formato ({doc?.extension}) no se puede previsualizar directamente en el
                navegador. Utilice el botón <strong>Descargar copia</strong> para abrirlo en su
                equipo.
              </Alert>
            )}
          </>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
        <Button onClick={onClose} variant="outlined" startIcon={<CloseRoundedIcon />}>
          Cerrar
        </Button>
        <Button
          onClick={handleDownload}
          variant="contained"
          startIcon={<DownloadRoundedIcon />}
        >
          Descargar copia
        </Button>
      </DialogActions>
    </Dialog>
  );
}

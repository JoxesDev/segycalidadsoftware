import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import HelpBanner from '../components/HelpBanner';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import { downloadMedicalDocument } from '../utils/downloadDocument';
import { extractApiError, formatBytes, formatDate } from '../utils/formatters';

export default function DocumentsPage() {
  const { user } = useAuth();
  const isPatient = user?.rol === 'paciente';

  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await axiosClient.get('/documentos');
        setDocs(data.data || []);
      } catch (err) {
        setError(extractApiError(err, 'No se pudo cargar el listado de documentos.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleDownload = async (doc) => {
    try {
      await downloadMedicalDocument(doc);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo descargar el documento.'));
    }
  };

  return (
    <Box>
      <Typography component="h1" variant="h4" gutterBottom>
        {isPatient ? 'Mis Documentos Clínicos' : 'Repositorio de Documentos Clínicos'}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Todos los archivos se almacenan cifrados en reposo (AES-256-GCM) con verificación SHA-256 y
        registro de auditoría en cada descarga.
      </Typography>

      <HelpBanner title="Protección de documentos sensibles (RF-4.4 / NFR-SEG-3)">
        Cada visualización o descarga descifra el archivo al vuelo solo para usuarios autorizados y
        genera una marca auditable en el registro de seguridad.
      </HelpBanner>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Card>
        <TableContainer>
          <Table aria-label="Tabla de documentos médicos">
            <TableHead>
              <TableRow>
                <TableCell>Archivo</TableCell>
                <TableCell>Examen Asociado</TableCell>
                {!isPatient && <TableCell>Paciente</TableCell>}
                <TableCell>Formato</TableCell>
                <TableCell>Fecha Examen</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={isPatient ? 5 : 6} align="center" sx={{ py: 6 }}>
                    <CircularProgress />
                  </TableCell>
                </TableRow>
              ) : docs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={isPatient ? 5 : 6} align="center" sx={{ py: 5 }}>
                    <Typography color="text.secondary">No existen documentos registrados.</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                docs.map((doc) => (
                  <TableRow key={doc.id} hover>
                    <TableCell>
                      <Typography fontWeight={600}>{doc.nombre_original}</Typography>
                      <Box className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                        <LockRoundedIcon sx={{ fontSize: 14 }} />
                        <span>{formatBytes(doc.tamano_bytes)} · Cifrado AES-256</span>
                      </Box>
                    </TableCell>
                    <TableCell>{doc.tipo_examen}</TableCell>
                    {!isPatient && (
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>
                          {doc.paciente_nombre}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {doc.paciente_rut}
                        </Typography>
                      </TableCell>
                    )}
                    <TableCell>
                      <Chip label={doc.extension} size="small" color="primary" variant="outlined" />
                    </TableCell>
                    <TableCell>{formatDate(doc.fecha_examen)}</TableCell>
                    <TableCell align="right">
                      <Box className="flex items-center justify-end gap-1.5">
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<VisibilityRoundedIcon />}
                          onClick={() => setPreviewDoc(doc)}
                        >
                          Ver
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<DownloadRoundedIcon />}
                          onClick={() => handleDownload(doc)}
                        >
                          Descargar
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <DocumentPreviewModal
        doc={previewDoc}
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
      />
    </Box>
  );
}

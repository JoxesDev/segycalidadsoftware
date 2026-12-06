import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import HelpBanner from '../components/HelpBanner';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import { downloadMedicalDocument } from '../utils/downloadDocument';
import {
  EXAM_STATUS_META,
  extractApiError,
  formatBytes,
  formatDate,
} from '../utils/formatters';

export default function ExamsPage() {
  const { user } = useAuth();
  const isPatient = user?.rol === 'paciente';

  const [exams, setExams] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null);

  const fetchExams = useCallback(async (q = '') => {
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosClient.get('/examenes', {
        params: q ? { q } : {},
      });
      setExams(data.data || []);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo obtener el listado de exámenes.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => fetchExams(search), 250);
    return () => clearTimeout(timer);
  }, [search, fetchExams]);

  const handleDownload = async (doc) => {
    try {
      await downloadMedicalDocument(doc);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo descargar el documento.'));
    }
  };

  return (
    <Box>
      <Box className="flex items-center justify-between gap-2 flex-wrap mb-4">
        <Box>
          <Typography component="h1" variant="h4">
            {isPatient ? 'Mis Exámenes Médicos' : 'Exámenes Médicos Registrados'}
          </Typography>
          <Typography color="text.secondary">
            {isPatient
              ? 'Consulte sus resultados médicos y descargue una copia segura de sus documentos.'
              : 'Vista general de exámenes. Para registrar o editar exámenes, abra la ficha del paciente.'}
          </Typography>
        </Box>
        {!isPatient && (
          <Button
            component={RouterLink}
            to="/pacientes"
            variant="contained"
            startIcon={<PersonRoundedIcon />}
          >
            Ir a Pacientes para Registrar Examen
          </Button>
        )}
      </Box>

      <HelpBanner title={isPatient ? 'Cómo ver o descargar sus resultados' : 'Acceso rápido'}>
        {isPatient
          ? 'Presione el botón "Ver documento" para leer su examen en pantalla o "Descargar" para guardar una copia en su computador o teléfono.'
          : 'Por seguridad clínica (NFR-USAB-4), la creación y edición de exámenes se realiza desde la ficha de cada paciente.'}
      </HelpBanner>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <TextField
            label={
              isPatient
                ? 'Buscar por nombre de examen o laboratorio'
                : 'Buscar por tipo de examen, paciente, RUT o laboratorio'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon />
                  </InputAdornment>
                ),
              },
            }}
          />
        </CardContent>
      </Card>

      {loading ? (
        <Box className="flex justify-center py-12">
          <CircularProgress />
        </Box>
      ) : exams.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <Typography color="text.secondary">
              No se encontraron exámenes médicos disponibles.
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Stack spacing={2.5}>
          {exams.map((ex) => {
            const status = EXAM_STATUS_META[ex.estado] || { label: ex.estado, color: 'default' };
            return (
              <Card key={ex.id}>
                <CardContent>
                  <Box className="flex items-start justify-between gap-2 flex-wrap mb-2">
                    <Box>
                      <Typography variant="h6">{ex.tipo_examen}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {!isPatient && ex.paciente_nombre ? (
                          <>
                            Paciente: <strong>{ex.paciente_nombre}</strong> ({ex.paciente_rut}) ·{' '}
                          </>
                        ) : null}
                        {ex.categoria} · Fecha: <strong>{formatDate(ex.fecha_examen)}</strong> ·{' '}
                        {ex.laboratorio || 'Laboratorio Cuidarte+'}
                      </Typography>
                    </Box>
                    <Box className="flex items-center gap-1.5 flex-wrap">
                      <Chip label={status.label} color={status.color} size="small" />
                      {!isPatient && (
                        <Button
                          component={RouterLink}
                          to={`/pacientes/${ex.paciente_id}`}
                          size="small"
                          variant="outlined"
                        >
                          Gestionar en Ficha
                        </Button>
                      )}
                    </Box>
                  </Box>

                  {ex.observaciones && (
                    <Box className="rounded-lg bg-slate-50 border border-slate-200 p-3 my-2">
                      <Typography variant="body2">{ex.observaciones}</Typography>
                    </Box>
                  )}

                  {ex.documentos?.length > 0 && (
                    <Stack spacing={1} sx={{ mt: 2 }}>
                      {ex.documentos.map((doc) => (
                        <Box
                          key={doc.id}
                          className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2 flex-wrap"
                        >
                          <Box className="flex items-center gap-2 min-w-0">
                            <DescriptionRoundedIcon color="primary" />
                            <Box className="min-w-0">
                              <Typography variant="body2" fontWeight={600} noWrap>
                                {doc.nombre_original}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {doc.extension} · {formatBytes(doc.tamano_bytes)}
                              </Typography>
                            </Box>
                          </Box>
                          <Box className="flex items-center gap-1.5">
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<VisibilityRoundedIcon />}
                              onClick={() => setPreviewDoc(doc)}
                            >
                              Ver documento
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
                        </Box>
                      ))}
                    </Stack>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      )}

      <DocumentPreviewModal
        doc={previewDoc}
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
      />
    </Box>
  );
}

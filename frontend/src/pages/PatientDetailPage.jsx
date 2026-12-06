import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import AddCircleOutlineRoundedIcon from '@mui/icons-material/AddCircleOutlineRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import ConfirmDialog from '../components/ConfirmDialog';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import { downloadMedicalDocument } from '../utils/downloadDocument';
import {
  EXAM_STATUS_META,
  extractApiError,
  formatBytes,
  formatDate,
} from '../utils/formatters';

const EMPTY_EXAM = {
  tipo_examen: '',
  categoria: 'Laboratorio Clínico',
  fecha_examen: new Date().toISOString().slice(0, 10),
  laboratorio: 'Laboratorio Central Cuidarte+',
  estado: 'disponible',
  observaciones: '',
};

export default function PatientDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const canEdit = user?.rol === 'medico' || user?.rol === 'administrador';

  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState(null);
  const [examForm, setExamForm] = useState(EMPTY_EXAM);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [savingExam, setSavingExam] = useState(false);

  const [confirmState, setConfirmState] = useState({ open: false, type: null, target: null });
  const [deleting, setDeleting] = useState(false);

  const [previewDoc, setPreviewDoc] = useState(null);

  const fetchPatient = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosClient.get(`/pacientes/${id}`);
      setPatient(data.data);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo cargar la ficha clínica del paciente.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchPatient();
  }, [fetchPatient]);

  const openCreateExam = () => {
    setEditingExam(null);
    setExamForm(EMPTY_EXAM);
    setSelectedFiles([]);
    setExamModalOpen(true);
  };

  const openEditExam = (ex) => {
    setEditingExam(ex);
    setExamForm({
      tipo_examen: ex.tipo_examen || '',
      categoria: ex.categoria || 'Laboratorio Clínico',
      fecha_examen: ex.fecha_examen ? String(ex.fecha_examen).slice(0, 10) : '',
      laboratorio: ex.laboratorio || '',
      estado: ex.estado || 'disponible',
      observaciones: ex.observaciones || '',
    });
    setSelectedFiles([]);
    setExamModalOpen(true);
  };

  const handleFilesChange = (e) => {
    const files = Array.from(e.target.files || []);
    setSelectedFiles(files);
  };

  const handleSaveExam = async (e) => {
    e.preventDefault();
    setSavingExam(true);
    setError('');
    setSuccess('');

    try {
      const formData = new FormData();
      formData.append('paciente_id', id);
      formData.append('tipo_examen', examForm.tipo_examen);
      formData.append('categoria', examForm.categoria);
      formData.append('fecha_examen', examForm.fecha_examen);
      formData.append('laboratorio', examForm.laboratorio);
      formData.append('estado', examForm.estado);
      formData.append('observaciones', examForm.observaciones);
      selectedFiles.forEach((f) => formData.append('documentos', f));

      if (editingExam) {
        await axiosClient.put(`/examenes/${editingExam.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setSuccess('Examen médico y documentos actualizados correctamente.');
      } else {
        await axiosClient.post('/examenes', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setSuccess('Nuevo examen médico registrado con éxito.');
      }
      setExamModalOpen(false);
      fetchPatient();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo guardar el examen médico.'));
    } finally {
      setSavingExam(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmState.target) return;
    setDeleting(true);
    setError('');
    try {
      if (confirmState.type === 'exam') {
        await axiosClient.delete(`/examenes/${confirmState.target.id}`);
        setSuccess('Examen médico eliminado lógicamente.');
      } else if (confirmState.type === 'doc') {
        await axiosClient.delete(`/documentos/${confirmState.target.id}`);
        setSuccess('Documento clínico eliminado lógicamente.');
      }
      setConfirmState({ open: false, type: null, target: null });
      fetchPatient();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo completar la eliminación.'));
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadDoc = async (doc) => {
    try {
      await downloadMedicalDocument(doc);
    } catch (err) {
      setError(extractApiError(err, 'Error al descargar el documento.'));
    }
  };

  if (loading) {
    return (
      <Box className="flex justify-center py-16">
        <CircularProgress />
      </Box>
    );
  }

  if (!patient) {
    return (
      <Box>
        <Alert severity="error" sx={{ mb: 2 }}>
          {error || 'No se encontró la ficha del paciente.'}
        </Alert>
        <Button component={RouterLink} to="/pacientes" startIcon={<ArrowBackRoundedIcon />}>
          Volver a Pacientes
        </Button>
      </Box>
    );
  }

  return (
    <Box>
      <Box className="mb-4 flex items-center justify-between gap-2 flex-wrap">
        <Button
          component={RouterLink}
          to="/pacientes"
          variant="outlined"
          startIcon={<ArrowBackRoundedIcon />}
        >
          Volver a Pacientes
        </Button>
        {canEdit && (
          <Button
            variant="contained"
            startIcon={<AddCircleOutlineRoundedIcon />}
            onClick={openCreateExam}
          >
            Registrar Nuevo Examen
          </Button>
        )}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}

      {/* Ficha Clínica del Paciente (RF-2.5) */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Box className="flex items-start justify-between gap-3 flex-wrap mb-3">
            <Box>
              <Typography component="h1" variant="h4">
                {patient.nombre_completo}
              </Typography>
              <Typography variant="subtitle1" color="text.secondary">
                RUT: <strong>{patient.rut}</strong> · Nacimiento: {formatDate(patient.fecha_nacimiento)}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Chip label={patient.prevision || 'Sin previsión'} color="primary" />
              {patient.grupo_sanguineo && (
                <Chip label={`Grupo ${patient.grupo_sanguineo}`} color="error" variant="outlined" />
              )}
            </Stack>
          </Box>

          <Divider sx={{ my: 2 }} />

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" color="text.secondary" display="block">
                Correo electrónico
              </Typography>
              <Typography fontWeight={600}>{patient.correo || 'No registrado'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" color="text.secondary" display="block">
                Teléfono (descifrado)
              </Typography>
              <Typography fontWeight={600}>{patient.telefono || 'No registrado'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" color="text.secondary" display="block">
                Centro de Salud
              </Typography>
              <Typography fontWeight={600}>
                {patient.empresa_nombre || 'Centro Médico Cuidarte+'}
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" color="text.secondary" display="block">
                Dirección (descifrada)
              </Typography>
              <Typography fontWeight={600}>{patient.direccion || 'No registrada'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" color="text.secondary" display="block">
                Antecedentes médicos
              </Typography>
              <Typography>{patient.antecedentes || 'Sin antecedentes registrados.'}</Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Exámenes Médicos del Paciente */}
      <Typography variant="h5" sx={{ mb: 2 }}>
        Historial de Exámenes Médicos ({patient.examenes?.length || 0})
      </Typography>

      {!patient.examenes?.length ? (
        <Card>
          <CardContent sx={{ py: 5, textAlign: 'center' }}>
            <Typography color="text.secondary" gutterBottom>
              Este paciente aún no registra exámenes médicos.
            </Typography>
            {canEdit && (
              <Button
                variant="contained"
                startIcon={<AddCircleOutlineRoundedIcon />}
                onClick={openCreateExam}
                sx={{ mt: 1 }}
              >
                Registrar primer examen
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <Stack spacing={2.5}>
          {patient.examenes.map((ex) => {
            const status = EXAM_STATUS_META[ex.estado] || { label: ex.estado, color: 'default' };
            return (
              <Card key={ex.id}>
                <CardContent>
                  <Box className="flex items-start justify-between gap-2 flex-wrap mb-2">
                    <Box>
                      <Typography variant="h6">{ex.tipo_examen}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {ex.categoria} · Fecha: <strong>{formatDate(ex.fecha_examen)}</strong> ·{' '}
                        {ex.laboratorio || 'Laboratorio Cuidarte+'}
                        {ex.medico_nombre ? ` · Profesional: ${ex.medico_nombre}` : ''}
                      </Typography>
                    </Box>
                    <Box className="flex items-center gap-1.5 flex-wrap">
                      <Chip label={status.label} color={status.color} size="small" />
                      {canEdit && (
                        <>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<EditRoundedIcon />}
                            onClick={() => openEditExam(ex)}
                          >
                            Editar / Adjuntar
                          </Button>
                          <Tooltip title="Eliminar examen (eliminación lógica)">
                            <IconButton
                              color="error"
                              aria-label={`Eliminar examen ${ex.tipo_examen}`}
                              onClick={() =>
                                setConfirmState({ open: true, type: 'exam', target: ex })
                              }
                            >
                              <DeleteOutlineRoundedIcon />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}
                    </Box>
                  </Box>

                  {ex.observaciones && (
                    <Box className="rounded-lg bg-slate-50 border border-slate-200 p-3 my-2">
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>
                        Observaciones clínicas:
                      </Typography>
                      <Typography variant="body2">{ex.observaciones}</Typography>
                    </Box>
                  )}

                  <Divider sx={{ my: 2 }} />

                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                    Documentos adjuntos ({ex.documentos?.length || 0})
                  </Typography>

                  {!ex.documentos?.length ? (
                    <Typography variant="body2" color="text.secondary">
                      Sin archivos adjuntos.
                    </Typography>
                  ) : (
                    <Stack spacing={1}>
                      {ex.documentos.map((doc) => (
                        <Box
                          key={doc.id}
                          className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2 flex-wrap bg-white"
                        >
                          <Box className="flex items-center gap-2 min-w-0">
                            <DescriptionRoundedIcon color="primary" />
                            <Box className="min-w-0">
                              <Typography variant="body2" fontWeight={600} noWrap>
                                {doc.nombre_original}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {doc.extension} · {formatBytes(doc.tamano_bytes)} · Cifrado AES-256
                              </Typography>
                            </Box>
                          </Box>
                          <Box className="flex items-center gap-1 flex-wrap">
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
                              onClick={() => handleDownloadDoc(doc)}
                            >
                              Descargar
                            </Button>
                            {canEdit && (
                              <Tooltip title="Eliminar documento">
                                <IconButton
                                  color="error"
                                  aria-label={`Eliminar documento ${doc.nombre_original}`}
                                  onClick={() =>
                                    setConfirmState({ open: true, type: 'doc', target: doc })
                                  }
                                >
                                  <DeleteOutlineRoundedIcon />
                                </IconButton>
                              </Tooltip>
                            )}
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

      {/* Modal Registrar / Editar Examen con múltiples archivos (RF-3.1, RF-3.2, RF-4.3) */}
      <Dialog
        open={examModalOpen}
        onClose={() => !savingExam && setExamModalOpen(false)}
        maxWidth="md"
        fullWidth
        aria-labelledby="exam-modal-title"
      >
        <DialogTitle id="exam-modal-title">
          {editingExam ? 'Editar Examen Médico y Adjuntar Documentos' : 'Registrar Nuevo Examen Médico'}
        </DialogTitle>
        <Box component="form" onSubmit={handleSaveExam}>
          <DialogContent dividers>
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Tipo de examen"
                  value={examForm.tipo_examen}
                  onChange={(e) => setExamForm({ ...examForm, tipo_examen: e.target.value })}
                  required
                  placeholder="Ej: Hemograma Completo, Radiografía de Tórax"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  label="Categoría"
                  value={examForm.categoria}
                  onChange={(e) => setExamForm({ ...examForm, categoria: e.target.value })}
                >
                  {[
                    'Laboratorio Clínico',
                    'Imagenología',
                    'Cardiología',
                    'Endocrinología',
                    'Neurología',
                    'Medicina General',
                  ].map((cat) => (
                    <MenuItem key={cat} value={cat}>
                      {cat}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Fecha del examen"
                  type="date"
                  value={examForm.fecha_examen}
                  onChange={(e) => setExamForm({ ...examForm, fecha_examen: e.target.value })}
                  required
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Laboratorio / Centro"
                  value={examForm.laboratorio}
                  onChange={(e) => setExamForm({ ...examForm, laboratorio: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  select
                  label="Estado"
                  value={examForm.estado}
                  onChange={(e) => setExamForm({ ...examForm, estado: e.target.value })}
                >
                  <MenuItem value="pendiente">Pendiente</MenuItem>
                  <MenuItem value="en_proceso">En proceso</MenuItem>
                  <MenuItem value="disponible">Disponible</MenuItem>
                  <MenuItem value="revisado">Revisado</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="Observaciones e informe clínico (cifrado en reposo)"
                  value={examForm.observaciones}
                  onChange={(e) => setExamForm({ ...examForm, observaciones: e.target.value })}
                  multiline
                  rows={3}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Box className="p-4 rounded-xl border-2 border-dashed border-brand-500/40 bg-brand-50/40">
                  <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                    Adjuntar documentos clínicos (permite múltiples archivos)
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                    Formatos permitidos: PDF, DOC, DOCX, PPT, PPTX, JPG, PNG (máximo 5 archivos de 10 MB c/u).
                  </Typography>
                  <Button
                    component="label"
                    variant="outlined"
                    startIcon={<UploadFileRoundedIcon />}
                  >
                    Seleccionar archivo(s)
                    <input
                      type="file"
                      hidden
                      multiple
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png"
                      onChange={handleFilesChange}
                    />
                  </Button>
                  {selectedFiles.length > 0 && (
                    <Box className="mt-2 flex flex-wrap gap-1.5">
                      {selectedFiles.map((f) => (
                        <Chip
                          key={`${f.name}-${f.size}`}
                          label={`${f.name} (${formatBytes(f.size)})`}
                          color="primary"
                          variant="outlined"
                        />
                      ))}
                    </Box>
                  )}
                </Box>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
            <Button onClick={() => setExamModalOpen(false)} variant="outlined" disabled={savingExam}>
              Cancelar
            </Button>
            <Button type="submit" variant="contained" disabled={savingExam}>
              {savingExam && 'Guardando...'}
              {!savingExam && (editingExam ? 'Guardar Cambios' : 'Registrar Examen')}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <ConfirmDialog
        open={confirmState.open}
        title={
          confirmState.type === 'exam'
            ? 'Confirmar eliminación lógica de examen'
            : 'Confirmar eliminación lógica de documento'
        }
        message={
          confirmState.type === 'exam'
            ? `¿Confirma que desea eliminar lógicamente el examen "${confirmState.target?.tipo_examen}" y sus documentos asociados?`
            : `¿Confirma que desea eliminar lógicamente el archivo "${confirmState.target?.nombre_original}"?`
        }
        confirmText="Sí, eliminar"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setConfirmState({ open: false, type: null, target: null })}
      />

      <DocumentPreviewModal
        doc={previewDoc}
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
      />
    </Box>
  );
}

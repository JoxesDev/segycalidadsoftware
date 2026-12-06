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
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import PersonAddAlt1RoundedIcon from '@mui/icons-material/PersonAddAlt1Rounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import HelpBanner from '../components/HelpBanner';
import ConfirmDialog from '../components/ConfirmDialog';
import { extractApiError, formatDate } from '../utils/formatters';

const EMPTY_FORM = {
  rut: '',
  nombres: '',
  apellidos: '',
  fecha_nacimiento: '',
  correo: '',
  telefono: '',
  direccion: '',
  prevision: 'FONASA B',
  grupo_sanguineo: 'O+',
  antecedentes: '',
};

export default function PatientsPage() {
  const { user } = useAuth();
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchPatients = useCallback(async (query = '') => {
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosClient.get('/pacientes', {
        params: query ? { q: query } : {},
      });
      setPatients(data.data || []);
    } catch (err) {
      setError(extractApiError(err, 'Error al consultar el listado de pacientes.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => fetchPatients(search), 250);
    return () => clearTimeout(timer);
  }, [search, fetchPatients]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      rut: p.rut || '',
      nombres: p.nombres || '',
      apellidos: p.apellidos || '',
      fecha_nacimiento: p.fecha_nacimiento ? String(p.fecha_nacimiento).slice(0, 10) : '',
      correo: p.correo || '',
      telefono: p.telefono || '',
      direccion: p.direccion || '',
      prevision: p.prevision || 'FONASA',
      grupo_sanguineo: p.grupo_sanguineo || '',
      antecedentes: p.antecedentes || '',
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (editingId) {
        await axiosClient.put(`/pacientes/${editingId}`, form);
        setSuccess('Ficha del paciente actualizada correctamente.');
      } else {
        await axiosClient.post('/pacientes', form);
        setSuccess('Paciente registrado exitosamente.');
      }
      setDialogOpen(false);
      fetchPatients(search);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo guardar el registro del paciente.'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axiosClient.delete(`/pacientes/${deleteTarget.id}`);
      setSuccess(`Paciente ${deleteTarget.nombre_completo} eliminado lógicamente.`);
      setDeleteTarget(null);
      fetchPatients(search);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo eliminar el paciente.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Box>
      <Box className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <Box>
          <Typography component="h1" variant="h4">
            Gestión de Pacientes
          </Typography>
          <Typography color="text.secondary">
            Busque un paciente registrado o cree una nueva ficha clínica para gestionar sus exámenes.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<PersonAddAlt1RoundedIcon />}
          onClick={openCreate}
        >
          Registrar Paciente
        </Button>
      </Box>

      <HelpBanner title="Flujo clínico recomendado (NFR-USAB-4)">
        Primero busque y seleccione al paciente usando el botón <strong>Ver Ficha y Exámenes</strong>.
        Dentro de su ficha podrá registrar nuevos exámenes médicos, adjuntar múltiples archivos y revisar
        su historial completo.
      </HelpBanner>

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

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <TextField
            label="Buscar paciente por RUT, nombre, apellido o correo"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ej: 7.654.321-6 o Rosa Soto"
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

      <Card>
        <TableContainer>
          <Table aria-label="Tabla de pacientes registrados">
            <TableHead>
              <TableRow>
                <TableCell>RUT</TableCell>
                <TableCell>Paciente</TableCell>
                <TableCell>Fecha Nac.</TableCell>
                <TableCell>Previsión</TableCell>
                <TableCell>Exámenes</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <CircularProgress />
                  </TableCell>
                </TableRow>
              ) : patients.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                    <Typography color="text.secondary">
                      No se encontraron pacientes con el criterio buscado.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                patients.map((p) => (
                  <TableRow key={p.id} hover>
                    <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{p.rut}</TableCell>
                    <TableCell>
                      <Typography fontWeight={600}>{p.nombre_completo}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {p.correo || 'Sin correo registrado'}
                      </Typography>
                    </TableCell>
                    <TableCell>{formatDate(p.fecha_nacimiento)}</TableCell>
                    <TableCell>
                      <Chip label={p.prevision || 'Sin especificar'} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={`${p.total_examenes || 0} examen(es)`}
                        size="small"
                        color="primary"
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Box className="flex items-center justify-end gap-1 flex-wrap">
                        <Button
                          component={RouterLink}
                          to={`/pacientes/${p.id}`}
                          variant="contained"
                          size="small"
                          startIcon={<VisibilityRoundedIcon />}
                        >
                          Ficha y Exámenes
                        </Button>
                        <Tooltip title="Editar paciente">
                          <IconButton
                            aria-label={`Editar datos de ${p.nombre_completo}`}
                            onClick={() => openEdit(p)}
                          >
                            <EditRoundedIcon />
                          </IconButton>
                        </Tooltip>
                        {user?.rol === 'administrador' && (
                          <Tooltip title="Eliminar lógicamente">
                            <IconButton
                              color="error"
                              aria-label={`Eliminar paciente ${p.nombre_completo}`}
                              onClick={() => setDeleteTarget(p)}
                            >
                              <DeleteOutlineRoundedIcon />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Modal Crear / Editar Paciente */}
      <Dialog
        open={dialogOpen}
        onClose={() => !saving && setDialogOpen(false)}
        maxWidth="md"
        fullWidth
        aria-labelledby="patient-modal-title"
      >
        <DialogTitle id="patient-modal-title">
          {editingId ? 'Editar Ficha de Paciente' : 'Registrar Nuevo Paciente'}
        </DialogTitle>
        <Box component="form" onSubmit={handleSave}>
          <DialogContent dividers>
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="RUT Chileno"
                  value={form.rut}
                  onChange={(e) => setForm({ ...form, rut: e.target.value })}
                  required
                  placeholder="Ej: 12.345.678-5"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Fecha de nacimiento"
                  type="date"
                  value={form.fecha_nacimiento}
                  onChange={(e) => setForm({ ...form, fecha_nacimiento: e.target.value })}
                  required
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Nombres"
                  value={form.nombres}
                  onChange={(e) => setForm({ ...form, nombres: e.target.value })}
                  required
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Apellidos"
                  value={form.apellidos}
                  onChange={(e) => setForm({ ...form, apellidos: e.target.value })}
                  required
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Correo electrónico"
                  type="email"
                  value={form.correo}
                  onChange={(e) => setForm({ ...form, correo: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Teléfono (cifrado en reposo)"
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                  placeholder="+56 9 1234 5678"
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="Dirección (cifrada en reposo)"
                  value={form.direccion}
                  onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  label="Previsión de Salud"
                  value={form.prevision}
                  onChange={(e) => setForm({ ...form, prevision: e.target.value })}
                >
                  {['FONASA A', 'FONASA B', 'FONASA C', 'FONASA D', 'ISAPRE', 'Particular'].map(
                    (opt) => (
                      <MenuItem key={opt} value={opt}>
                        {opt}
                      </MenuItem>
                    )
                  )}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  label="Grupo Sanguíneo"
                  value={form.grupo_sanguineo}
                  onChange={(e) => setForm({ ...form, grupo_sanguineo: e.target.value })}
                >
                  {['', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((opt) => (
                    <MenuItem key={opt || 'none'} value={opt}>
                      {opt || 'No informado'}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="Antecedentes médicos relevantes (cifrados AES-256-GCM)"
                  value={form.antecedentes}
                  onChange={(e) => setForm({ ...form, antecedentes: e.target.value })}
                  multiline
                  rows={3}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
            <Button onClick={() => setDialogOpen(false)} variant="outlined" disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving && 'Guardando...'}
              {!saving && (editingId ? 'Guardar Cambios' : 'Registrar Paciente')}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Confirmar eliminación lógica de paciente"
        message={`¿Confirma que desea desactivar el registro del paciente ${deleteTarget?.nombre_completo} (${deleteTarget?.rut})? Esta acción quedará registrada en auditoría.`}
        confirmText="Sí, eliminar paciente"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Box>
  );
}

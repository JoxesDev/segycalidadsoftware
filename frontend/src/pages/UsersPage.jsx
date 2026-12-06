import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Select,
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
import PersonAddRoundedIcon from '@mui/icons-material/PersonAddRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { ROLE_LABELS, extractApiError, formatDateTime } from '../utils/formatters';

const ROLE_COLORS = {
  administrador: 'secondary',
  medico: 'primary',
  paciente: 'default',
};

const EMPTY_USER = {
  nombre_usuario: '',
  nombre_completo: '',
  correo: '',
  rut: '',
  rol: 'medico',
  contrasena: '',
  empresa_ids: [1],
  activo: true,
};

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [search, setSearch] = useState('');
  const [rolFilter, setRolFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(EMPTY_USER);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [usersRes, empRes] = await Promise.all([
        axiosClient.get('/usuarios', {
          params: {
            ...(search ? { q: search } : {}),
            ...(rolFilter ? { rol: rolFilter } : {}),
            incluir_inactivos: 'true',
          },
        }),
        axiosClient.get('/roles/empresas'),
      ]);
      setUsers(usersRes.data.data || []);
      setEmpresas(empRes.data.data || []);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo cargar la gestión de usuarios.'));
    } finally {
      setLoading(false);
    }
  }, [search, rolFilter]);

  useEffect(() => {
    const t = setTimeout(fetchData, 200);
    return () => clearTimeout(t);
  }, [fetchData]);

  const openCreate = () => {
    setEditingUser(null);
    setForm({
      ...EMPTY_USER,
      empresa_ids: empresas.length ? [empresas[0].id] : [1],
    });
    setDialogOpen(true);
  };

  const openEdit = (u) => {
    setEditingUser(u);
    setForm({
      nombre_usuario: u.nombre_usuario,
      nombre_completo: u.nombre_completo || '',
      correo: u.correo || '',
      rut: u.rut || '',
      rol: u.rol,
      contrasena: '',
      empresa_ids: (u.empresas || []).map((e) => e.id),
      activo: u.activo,
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (editingUser) {
        const payload = {
          nombre_completo: form.nombre_completo,
          correo: form.correo,
          rut: form.rut,
          rol: form.rol,
          activo: form.activo,
          empresa_ids: form.empresa_ids,
          ...(form.contrasena ? { contrasena: form.contrasena } : {}),
        };
        await axiosClient.put(`/usuarios/${editingUser.id}`, payload);
        setSuccess(`Usuario ${editingUser.nombre_usuario} actualizado correctamente.`);
      } else {
        await axiosClient.post('/usuarios', form);
        setSuccess(`Usuario ${form.nombre_usuario} creado exitosamente.`);
      }
      setDialogOpen(false);
      fetchData();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo guardar el usuario.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await axiosClient.delete(`/usuarios/${deleteTarget.id}`);
      setSuccess(`Usuario ${deleteTarget.nombre_usuario} desactivado correctamente.`);
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo eliminar el usuario.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Box>
      <Box className="flex items-center justify-between gap-2 flex-wrap mb-4">
        <Box>
          <Typography component="h1" variant="h4">
            Gestión de Usuarios y Roles
          </Typography>
          <Typography color="text.secondary">
            Administre cuentas, roles (Administrador, Médico, Paciente) y centros de salud asociados.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<PersonAddRoundedIcon />} onClick={openCreate}>
          Nuevo Usuario
        </Button>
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

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 8 }}>
              <TextField
                label="Buscar por usuario, nombre, RUT o correo"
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
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                label="Filtrar por rol"
                value={rolFilter}
                onChange={(e) => setRolFilter(e.target.value)}
              >
                <MenuItem value="">Todos los roles</MenuItem>
                <MenuItem value="administrador">Administrador</MenuItem>
                <MenuItem value="medico">Médico</MenuItem>
                <MenuItem value="paciente">Paciente</MenuItem>
              </TextField>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card>
        <TableContainer>
          <Table aria-label="Tabla de usuarios de la plataforma">
            <TableHead>
              <TableRow>
                <TableCell>Usuario</TableCell>
                <TableCell>Nombre / Correo</TableCell>
                <TableCell>Rol</TableCell>
                <TableCell>Empresas</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Último acceso</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                    <CircularProgress />
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u) => (
                  <TableRow key={u.id} hover>
                    <TableCell sx={{ fontWeight: 700 }}>{u.nombre_usuario}</TableCell>
                    <TableCell>
                      <Typography fontWeight={600}>{u.nombre_completo}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {u.correo} {u.rut ? `· ${u.rut}` : ''}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={ROLE_LABELS[u.rol] || u.rol}
                        color={ROLE_COLORS[u.rol] || 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      {(u.empresas || []).map((e) => e.nombre).join(', ') || '—'}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={u.activo ? 'Activo' : 'Eliminado'}
                        color={u.activo ? 'success' : 'error'}
                        size="small"
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>{formatDateTime(u.ultimo_acceso)}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Editar usuario / cambiar rol">
                        <IconButton
                          aria-label={`Editar usuario ${u.nombre_usuario}`}
                          onClick={() => openEdit(u)}
                        >
                          <EditRoundedIcon />
                        </IconButton>
                      </Tooltip>
                      {u.activo && u.id !== currentUser?.id && (
                        <Tooltip title="Eliminar usuario (eliminación lógica)">
                          <IconButton
                            color="error"
                            aria-label={`Eliminar usuario ${u.nombre_usuario}`}
                            onClick={() => setDeleteTarget(u)}
                          >
                            <DeleteOutlineRoundedIcon />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Modal Crear / Editar Usuario */}
      <Dialog
        open={dialogOpen}
        onClose={() => !saving && setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        aria-labelledby="user-modal-title"
      >
        <DialogTitle id="user-modal-title">
          {editingUser ? `Editar Usuario: ${editingUser.nombre_usuario}` : 'Crear Nuevo Usuario'}
        </DialogTitle>
        <Box component="form" onSubmit={handleSave}>
          <DialogContent dividers className="space-y-4">
            {!editingUser && (
              <TextField
                label="Nombre de usuario"
                value={form.nombre_usuario}
                onChange={(e) => setForm({ ...form, nombre_usuario: e.target.value })}
                required
              />
            )}
            <TextField
              label="Nombre completo"
              value={form.nombre_completo}
              onChange={(e) => setForm({ ...form, nombre_completo: e.target.value })}
              required
            />
            <TextField
              label="Correo electrónico"
              type="email"
              value={form.correo}
              onChange={(e) => setForm({ ...form, correo: e.target.value })}
              required
            />
            <TextField
              label="RUT (opcional)"
              value={form.rut}
              onChange={(e) => setForm({ ...form, rut: e.target.value })}
            />
            <TextField
              select
              label="Rol del usuario"
              value={form.rol}
              onChange={(e) => setForm({ ...form, rol: e.target.value })}
              required
            >
              <MenuItem value="administrador">Administrador</MenuItem>
              <MenuItem value="medico">Médico</MenuItem>
              <MenuItem value="paciente">Paciente</MenuItem>
            </TextField>

            <FormControl fullWidth>
              <InputLabel id="empresas-select-label">Empresas / Centros de Salud</InputLabel>
              <Select
                labelId="empresas-select-label"
                multiple
                value={form.empresa_ids}
                onChange={(e) => setForm({ ...form, empresa_ids: e.target.value })}
                input={<OutlinedInput label="Empresas / Centros de Salud" />}
                renderValue={(selected) =>
                  empresas
                    .filter((emp) => selected.includes(emp.id))
                    .map((emp) => emp.nombre)
                    .join(', ')
                }
              >
                {empresas.map((emp) => (
                  <MenuItem key={emp.id} value={emp.id}>
                    <Checkbox checked={form.empresa_ids.includes(emp.id)} />
                    <ListItemText primary={emp.nombre} />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {editingUser && (
              <TextField
                select
                label="Estado de la cuenta"
                value={form.activo ? 'true' : 'false'}
                onChange={(e) => setForm({ ...form, activo: e.target.value === 'true' })}
              >
                <MenuItem value="true">Activa</MenuItem>
                <MenuItem value="false">Inactiva / Eliminada</MenuItem>
              </TextField>
            )}

            <TextField
              label={
                editingUser
                  ? 'Nueva contraseña (dejar vacío para mantener actual)'
                  : 'Contraseña (mín. 12 caracteres, mayús, minús, número y símbolo)'
              }
              type="password"
              value={form.contrasena}
              onChange={(e) => setForm({ ...form, contrasena: e.target.value })}
              required={!editingUser}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
            <Button onClick={() => setDialogOpen(false)} variant="outlined" disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Confirmar eliminación de usuario"
        message={`¿Confirma que desea eliminar lógicamente al usuario "${deleteTarget?.nombre_usuario}"? Se revocarán todas sus sesiones activas.`}
        confirmText="Sí, eliminar usuario"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Box>
  );
}

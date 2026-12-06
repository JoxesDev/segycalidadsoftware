import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import axiosClient from '../api/axiosClient';
import { AUDIT_LEVEL_META, extractApiError, formatDateTime } from '../utils/formatters';

export default function AuditPage() {
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({ total: 0, alertas: 0, advertencias: 0 });
  const [filters, setFilters] = useState({ nivel: '', entidad: '', usuario: '', accion: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => String(v).trim() !== '')
      );
      const { data } = await axiosClient.get('/auditoria', { params });
      setLogs(data.data || []);
      setSummary(data.summary || { total: 0, alertas: 0, advertencias: 0 });
    } catch (err) {
      setError(extractApiError(err, 'No se pudieron cargar los registros de auditoría.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const t = setTimeout(fetchLogs, 200);
    return () => clearTimeout(t);
  }, [fetchLogs]);

  const handleExportCsv = () => {
    const headers = ['ID', 'Fecha', 'Usuario', 'Rol', 'Nivel', 'Acción', 'Entidad', 'IP', 'Detalle'];
    const rows = logs.map((l) => [
      l.id,
      l.creado_en,
      l.nombre_usuario || '',
      l.rol || '',
      l.nivel,
      l.accion,
      l.entidad,
      l.ip_origen || '',
      JSON.stringify(l.detalle || {}).replace(/"/g, '""'),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `auditoria_cuidarte_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box>
      <Box className="flex items-center justify-between gap-2 flex-wrap mb-4">
        <Box>
          <Typography component="h1" variant="h4">
            Auditoría y Alertas de Seguridad
          </Typography>
          <Typography color="text.secondary">
            Trazabilidad completa de acciones críticas, accesos a documentos y alertas de seguridad (RF-5.1).
          </Typography>
        </Box>
        <Box className="flex gap-2">
          <Button variant="outlined" startIcon={<RefreshRoundedIcon />} onClick={fetchLogs}>
            Actualizar
          </Button>
          <Button
            variant="contained"
            startIcon={<DownloadRoundedIcon />}
            onClick={handleExportCsv}
            disabled={logs.length === 0}
          >
            Exportar CSV
          </Button>
        </Box>
      </Box>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">
                Total Eventos Registrados
              </Typography>
              <Typography variant="h4">{summary.total}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="warning.main" fontWeight={700}>
                Advertencias (WARN)
              </Typography>
              <Typography variant="h4" color="warning.main">
                {summary.advertencias}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="error.main" fontWeight={700}>
                Alertas de Seguridad (ALERT)
              </Typography>
              <Typography variant="h4" color="error.main">
                {summary.alertas}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField
                select
                label="Nivel"
                value={filters.nivel}
                onChange={(e) => setFilters({ ...filters, nivel: e.target.value })}
              >
                <MenuItem value="">Todos</MenuItem>
                <MenuItem value="INFO">INFO</MenuItem>
                <MenuItem value="WARN">WARN</MenuItem>
                <MenuItem value="ALERT">ALERT</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField
                select
                label="Entidad"
                value={filters.entidad}
                onChange={(e) => setFilters({ ...filters, entidad: e.target.value })}
              >
                <MenuItem value="">Todas</MenuItem>
                <MenuItem value="auth">Autenticación</MenuItem>
                <MenuItem value="usuarios">Usuarios</MenuItem>
                <MenuItem value="pacientes">Pacientes</MenuItem>
                <MenuItem value="examenes_medicos">Exámenes Médicos</MenuItem>
                <MenuItem value="documentos_medicos">Documentos</MenuItem>
                <MenuItem value="seguridad">Seguridad</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField
                label="Usuario"
                value={filters.usuario}
                onChange={(e) => setFilters({ ...filters, usuario: e.target.value })}
                placeholder="Ej: dr.araya"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField
                label="Acción"
                value={filters.accion}
                onChange={(e) => setFilters({ ...filters, accion: e.target.value })}
                placeholder="Ej: DESCARGAR"
              />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card>
        <TableContainer>
          <Table size="small" aria-label="Registros de auditoría del sistema">
            <TableHead>
              <TableRow>
                <TableCell>Fecha y Hora</TableCell>
                <TableCell>Nivel</TableCell>
                <TableCell>Usuario / Rol</TableCell>
                <TableCell>Acción</TableCell>
                <TableCell>Entidad</TableCell>
                <TableCell>IP Origen</TableCell>
                <TableCell>Detalle</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                    <CircularProgress />
                  </TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                    <Typography color="text.secondary">
                      No hay registros de auditoría para los filtros seleccionados.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((ev) => {
                  const meta = AUDIT_LEVEL_META[ev.nivel] || { label: ev.nivel, color: 'default' };
                  return (
                    <TableRow key={ev.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {formatDateTime(ev.creado_en)}
                      </TableCell>
                      <TableCell>
                        <Chip label={ev.nivel} color={meta.color} size="small" />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>
                          {ev.nombre_usuario}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {ev.rol}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>{ev.accion}</TableCell>
                      <TableCell>{ev.entidad}</TableCell>
                      <TableCell>{ev.ip_origen}</TableCell>
                      <TableCell sx={{ maxWidth: 280 }}>
                        <Typography variant="caption" sx={{ wordBreak: 'break-word' }}>
                          {ev.detalle && Object.keys(ev.detalle).length > 0
                            ? JSON.stringify(ev.detalle)
                            : '—'}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
}

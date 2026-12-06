import React, { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import PeopleRoundedIcon from '@mui/icons-material/PeopleRounded';
import MedicalInformationRoundedIcon from '@mui/icons-material/MedicalInformationRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import SecurityRoundedIcon from '@mui/icons-material/SecurityRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import HelpBanner from '../components/HelpBanner';
import {
  AUDIT_LEVEL_META,
  EXAM_STATUS_META,
  ROLE_LABELS,
  extractApiError,
  formatDate,
  formatDateTime,
} from '../utils/formatters';

function MetricCard({ title, value, icon, color = 'primary.main', to }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent className="flex flex-col justify-between h-full gap-3">
        <Box className="flex items-start justify-between gap-2">
          <Box>
            <Typography variant="body2" color="text.secondary" fontWeight={600}>
              {title}
            </Typography>
            <Typography variant="h4" sx={{ mt: 0.5 }}>
              {value ?? 0}
            </Typography>
          </Box>
          <Box
            className="w-12 h-12 rounded-xl flex items-center justify-center"
            sx={{ bgcolor: color, color: '#ffffff' }}
          >
            {icon}
          </Box>
        </Box>
        {to && (
          <Button
            component={RouterLink}
            to={to}
            size="small"
            endIcon={<ArrowForwardRoundedIcon />}
            sx={{ alignSelf: 'flex-start', px: 0 }}
          >
            Ir a sección
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await axiosClient.get('/dashboard');
        setSummary(data);
      } catch (err) {
        setError(extractApiError(err, 'No se pudo cargar el panel principal.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <Box className="flex justify-center py-16">
        <CircularProgress />
      </Box>
    );
  }

  const metrics = summary?.metrics || {};

  return (
    <Box>
      <Box className="mb-5">
        <Typography component="h1" variant="h4">
          Hola, {user?.nombre_completo}
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Panel de {ROLE_LABELS[user?.rol] || user?.rol} · Empresas asociadas:{' '}
          {user?.empresas?.map((e) => e.nombre).join(', ') || 'Centro Médico Cuidarte+'}
        </Typography>
      </Box>

      <HelpBanner title="¿Qué puede hacer desde aquí?">
        {user?.rol === 'paciente' &&
          'Puede consultar sus exámenes médicos registrados y descargar una copia segura de sus documentos clínicos en formato PDF o imagen.'}
        {user?.rol === 'medico' &&
          'Para registrar o consultar exámenes médicos, ingrese primero a "Pacientes", busque al paciente y abra su ficha clínica para gestionar sus exámenes y archivos.'}
        {user?.rol === 'administrador' &&
          'Supervise usuarios, roles, pacientes, exámenes clínicos y revise los eventos y alertas de seguridad en el módulo de Auditoría.'}
      </HelpBanner>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={2.5} sx={{ mb: 4 }}>
        {user?.rol === 'paciente' ? (
          <>
            <Grid size={{ xs: 12, sm: 6 }}>
              <MetricCard
                title="Mis Exámenes Registrados"
                value={metrics.total_examenes}
                icon={<MedicalInformationRoundedIcon />}
                to="/examenes"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <MetricCard
                title="Mis Documentos Disponibles"
                value={metrics.total_documentos}
                icon={<DescriptionRoundedIcon />}
                color="secondary.main"
                to="/documentos"
              />
            </Grid>
          </>
        ) : (
          <>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <MetricCard
                title="Pacientes Activos"
                value={metrics.total_pacientes}
                icon={<PeopleRoundedIcon />}
                to="/pacientes"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <MetricCard
                title="Exámenes Médicos"
                value={metrics.total_examenes}
                icon={<MedicalInformationRoundedIcon />}
                color="secondary.main"
                to="/examenes"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <MetricCard
                title="Documentos Cifrados"
                value={metrics.total_documentos}
                icon={<DescriptionRoundedIcon />}
                color="success.main"
                to="/documentos"
              />
            </Grid>
            {user?.rol === 'administrador' && (
              <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
                <MetricCard
                  title="Alertas de Seguridad"
                  value={metrics.alertas_seguridad}
                  icon={<SecurityRoundedIcon />}
                  color={metrics.alertas_seguridad > 0 ? 'error.main' : 'primary.dark'}
                  to="/auditoria"
                />
              </Grid>
            )}
          </>
        )}
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: user?.rol === 'administrador' ? 7 : 12 }}>
          <Card>
            <CardContent>
              <Box className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                <Typography variant="h6">
                  {user?.rol === 'paciente' ? 'Mis últimos exámenes médicos' : 'Exámenes recientes'}
                </Typography>
                <Button component={RouterLink} to="/examenes" size="small">
                  Ver todos
                </Button>
              </Box>

              {summary?.recentExams?.length ? (
                <Stack spacing={1.5}>
                  {summary.recentExams.map((ex) => {
                    const status = EXAM_STATUS_META[ex.estado] || {
                      label: ex.estado,
                      color: 'default',
                    };
                    return (
                      <Box
                        key={ex.id}
                        className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3 flex-wrap bg-slate-50/70"
                      >
                        <Box>
                          <Typography fontWeight={700}>{ex.tipo_examen}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {ex.paciente_nombre ? `${ex.paciente_nombre} (${ex.paciente_rut}) · ` : ''}
                            Fecha: {formatDate(ex.fecha_examen)} · {ex.total_documentos} archivo(s)
                          </Typography>
                        </Box>
                        <Box className="flex items-center gap-2">
                          <Chip label={status.label} color={status.color} size="small" />
                          {user?.rol !== 'paciente' && ex.paciente_id && (
                            <Button
                              component={RouterLink}
                              to={`/pacientes/${ex.paciente_id}`}
                              size="small"
                              variant="outlined"
                            >
                              Abrir ficha
                            </Button>
                          )}
                        </Box>
                      </Box>
                    );
                  })}
                </Stack>
              ) : (
                <Typography color="text.secondary">
                  Aún no existen exámenes médicos registrados.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {user?.rol === 'administrador' && (
          <Grid size={{ xs: 12, lg: 5 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Box className="flex items-center justify-between gap-2 mb-3">
                  <Typography variant="h6">Últimos eventos de auditoría</Typography>
                  <Button
                    component={RouterLink}
                    to="/auditoria"
                    size="small"
                    startIcon={<ManageAccountsRoundedIcon />}
                  >
                    Ver auditoría
                  </Button>
                </Box>
                <Stack spacing={1.2}>
                  {(summary?.recentAudits || []).map((ev) => {
                    const meta = AUDIT_LEVEL_META[ev.nivel] || { label: ev.nivel, color: 'default' };
                    return (
                      <Box
                        key={ev.id}
                        className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <Box className="min-w-0">
                          <Typography variant="body2" fontWeight={700} noWrap>
                            {ev.accion}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" display="block">
                            {ev.nombre_usuario} ({ev.rol}) · {formatDateTime(ev.creado_en)}
                          </Typography>
                        </Box>
                        <Chip label={ev.nivel} color={meta.color} size="small" />
                      </Box>
                    );
                  })}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}

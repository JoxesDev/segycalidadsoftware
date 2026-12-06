export const formatDate = (value) => {
  if (!value) return '—';
  const str = String(value);
  // Evitar desfase de zona horaria en fechas YYYY-MM-DD
  const datePart = str.includes('T') ? str.split('T')[0] : str;
  const parts = datePart.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return new Date(value).toLocaleDateString('es-CL');
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString('es-CL', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
};

export const formatBytes = (bytes) => {
  if (!bytes && bytes !== 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const ROLE_LABELS = {
  administrador: 'Administrador',
  medico: 'Médico',
  paciente: 'Paciente',
};

export const EXAM_STATUS_META = {
  pendiente: { label: 'Pendiente', color: 'warning' },
  en_proceso: { label: 'En proceso', color: 'info' },
  disponible: { label: 'Disponible', color: 'success' },
  revisado: { label: 'Revisado', color: 'primary' },
};

export const AUDIT_LEVEL_META = {
  INFO: { label: 'Información', color: 'info' },
  WARN: { label: 'Advertencia', color: 'warning' },
  ALERT: { label: 'Alerta de Seguridad', color: 'error' },
};

export const extractApiError = (err, fallback = 'Ocurrió un error al procesar su solicitud.') => {
  const data = err?.response?.data;
  if (data?.details?.length) {
    return `${data.message || ''} ${data.details.map((d) => d.message).join(' ')}`.trim();
  }
  return data?.message || data?.error || fallback;
};

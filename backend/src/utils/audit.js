const db = require('../config/db');
const logger = require('./logger');

const extractClientIp = (req) => {
  if (!req) return 'system';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || 'unknown';
};

/**
 * Registra una acción crítica o alerta de seguridad en la tabla auditoria (RF-5.1).
 */
const logAudit = async ({
  req,
  usuarioId = null,
  nombreUsuario = null,
  rol = null,
  accion,
  entidad,
  entidadId = null,
  nivel = 'INFO',
  detalle = {},
}) => {
  const actorId = usuarioId ?? req?.user?.id ?? null;
  const actorName = nombreUsuario ?? req?.user?.nombre_usuario ?? 'anonimo';
  const actorRole = rol ?? req?.user?.rol ?? 'anonimo';
  const ip = extractClientIp(req);
  const userAgent = req?.headers?.['user-agent']?.slice(0, 250) || null;
  const cleanDetail = logger.sanitizeMeta(detalle || {});

  try {
    await db.query(
      `INSERT INTO auditoria
        (usuario_id, nombre_usuario, rol, accion, entidad, entidad_id, nivel, detalle, ip_origen, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)`,
      [
        actorId,
        actorName,
        actorRole,
        accion,
        entidad,
        entidadId ? String(entidadId) : null,
        nivel,
        JSON.stringify(cleanDetail),
        ip,
        userAgent,
      ]
    );
  } catch (err) {
    logger.error('No se pudo persistir evento de auditoría', {
      accion,
      entidad,
      error: err.message,
    });
  }
};

module.exports = {
  logAudit,
  extractClientIp,
};

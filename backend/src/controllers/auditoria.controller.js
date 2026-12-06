const db = require('../config/db');

// GET /api/auditoria (RF-5.1) - Solo Administrador
const listAuditLogs = async (req, res, next) => {
  try {
    const {
      accion = '',
      entidad = '',
      nivel = '',
      usuario = '',
      limit = '100',
      offset = '0',
    } = req.query;

    const params = [];
    const conditions = [];

    if (accion.trim()) {
      params.push(`%${accion.trim().toUpperCase()}%`);
      conditions.push(`UPPER(accion) LIKE $${params.length}`);
    }
    if (entidad.trim()) {
      params.push(entidad.trim().toLowerCase());
      conditions.push(`LOWER(entidad) = $${params.length}`);
    }
    if (nivel.trim()) {
      params.push(nivel.trim().toUpperCase());
      conditions.push(`nivel = $${params.length}`);
    }
    if (usuario.trim()) {
      params.push(`%${usuario.trim().toLowerCase()}%`);
      conditions.push(`LOWER(COALESCE(nombre_usuario, '')) LIKE $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 500);
    const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

    const countRes = await db.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE nivel = 'ALERT')::int AS alertas,
              COUNT(*) FILTER (WHERE nivel = 'WARN')::int AS advertencias
       FROM auditoria ${whereClause}`,
      params
    );

    const dataParams = [...params, safeLimit, safeOffset];
    const rowsRes = await db.query(
      `SELECT id, usuario_id, nombre_usuario, rol, accion, entidad, entidad_id,
              nivel, detalle, ip_origen, user_agent, creado_en
       FROM auditoria
       ${whereClause}
       ORDER BY creado_en DESC, id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      dataParams
    );

    return res.json({
      data: rowsRes.rows,
      summary: countRes.rows[0],
      pagination: {
        limit: safeLimit,
        offset: safeOffset,
        total: countRes.rows[0].total,
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listAuditLogs,
};

const db = require('../config/db');

// GET /api/dashboard
const getDashboardSummary = async (req, res, next) => {
  try {
    const { rol, id: userId } = req.user;

    if (rol === 'paciente') {
      const statsRes = await db.query(
        `SELECT
           (SELECT COUNT(*)::int
            FROM examenes_medicos ex
            JOIN pacientes p ON p.id = ex.paciente_id
            WHERE p.usuario_id = $1 AND ex.activo = TRUE AND p.activo = TRUE) AS total_examenes,
           (SELECT COUNT(*)::int
            FROM documentos_medicos d
            JOIN examenes_medicos ex ON ex.id = d.examen_id
            JOIN pacientes p ON p.id = ex.paciente_id
            WHERE p.usuario_id = $1 AND d.activo = TRUE AND ex.activo = TRUE AND p.activo = TRUE) AS total_documentos`,
        [userId]
      );

      const recentExams = await db.query(
        `SELECT ex.id, ex.tipo_examen, ex.categoria, ex.fecha_examen, ex.laboratorio, ex.estado,
                COUNT(d.id) FILTER (WHERE d.activo = TRUE)::int AS total_documentos
         FROM examenes_medicos ex
         JOIN pacientes p ON p.id = ex.paciente_id
         LEFT JOIN documentos_medicos d ON d.examen_id = ex.id
         WHERE p.usuario_id = $1 AND ex.activo = TRUE AND p.activo = TRUE
         GROUP BY ex.id
         ORDER BY ex.fecha_examen DESC
         LIMIT 5`,
        [userId]
      );

      return res.json({
        rol,
        metrics: statsRes.rows[0],
        recentExams: recentExams.rows,
      });
    }

    // Médico o Administrador
    const statsRes = await db.query(
      `SELECT
         (SELECT COUNT(*)::int FROM pacientes WHERE activo = TRUE) AS total_pacientes,
         (SELECT COUNT(*)::int FROM examenes_medicos WHERE activo = TRUE) AS total_examenes,
         (SELECT COUNT(*)::int FROM documentos_medicos WHERE activo = TRUE) AS total_documentos,
         (SELECT COUNT(*)::int FROM usuarios WHERE activo = TRUE) AS total_usuarios,
         (SELECT COUNT(*)::int FROM auditoria WHERE nivel = 'ALERT') AS alertas_seguridad`
    );

    const recentExams = await db.query(
      `SELECT ex.id, ex.paciente_id, ex.tipo_examen, ex.categoria, ex.fecha_examen, ex.estado,
              (p.nombres || ' ' || p.apellidos) AS paciente_nombre, p.rut AS paciente_rut,
              COUNT(d.id) FILTER (WHERE d.activo = TRUE)::int AS total_documentos
       FROM examenes_medicos ex
       JOIN pacientes p ON p.id = ex.paciente_id
       LEFT JOIN documentos_medicos d ON d.examen_id = ex.id
       WHERE ex.activo = TRUE AND p.activo = TRUE
       GROUP BY ex.id, p.nombres, p.apellidos, p.rut
       ORDER BY ex.creado_en DESC
       LIMIT 6`
    );

    let recentAudits = [];
    if (rol === 'administrador') {
      const auditRes = await db.query(
        `SELECT id, nombre_usuario, rol, accion, entidad, nivel, creado_en
         FROM auditoria
         ORDER BY creado_en DESC
         LIMIT 6`
      );
      recentAudits = auditRes.rows;
    }

    return res.json({
      rol,
      metrics: statsRes.rows[0],
      recentExams: recentExams.rows,
      recentAudits,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getDashboardSummary,
};

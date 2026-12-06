const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const db = require('../config/db');
const config = require('../config/env');
const {
  encryptText,
  decryptText,
  encryptBuffer,
  sha256,
} = require('../utils/crypto');
const { verifyMagicBytes } = require('../middlewares/upload');
const { logAudit } = require('../utils/audit');

const ensureStorageDir = async () => {
  await fs.mkdir(config.storageDir, { recursive: true });
};

const saveEncryptedFiles = async (client, files, examenId, userId, req) => {
  if (!files || files.length === 0) return [];
  await ensureStorageDir();

  const savedDocs = [];
  for (const file of files) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!verifyMagicBytes(file.buffer, ext)) {
      const err = new Error(
        `El archivo "${file.originalname}" no coincide con su formato declarado (${ext}). Carga rechazada por seguridad.`
      );
      err.statusCode = 400;
      throw err;
    }

    const fileHash = sha256(file.buffer);
    const encryptedContent = encryptBuffer(file.buffer);
    const storageName = `${crypto.randomUUID()}.enc`;
    const fullPath = path.join(config.storageDir, storageName);

    await fs.writeFile(fullPath, encryptedContent, { mode: 0o600 });

    const docRes = await client.query(
      `INSERT INTO documentos_medicos
        (examen_id, nombre_original, nombre_storage, mime_type, extension, tamano_bytes, sha256_hash, cifrado, subido_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8)
       RETURNING id, examen_id, nombre_original, mime_type, extension, tamano_bytes, creado_en`,
      [
        examenId,
        path.basename(file.originalname),
        storageName,
        file.mimetype,
        ext.replace('.', '').toUpperCase(),
        file.size,
        fileHash,
        userId,
      ]
    );

    savedDocs.push(docRes.rows[0]);

    await logAudit({
      req,
      accion: 'SUBIR_DOCUMENTO',
      entidad: 'documentos_medicos',
      entidadId: docRes.rows[0].id,
      nivel: 'INFO',
      detalle: {
        examen_id: examenId,
        nombre: path.basename(file.originalname),
        tamano_bytes: file.size,
        cifrado: true,
      },
    });
  }

  return savedDocs;
};

const formatExamRow = (row) => ({
  id: row.id,
  paciente_id: row.paciente_id,
  paciente_nombre: row.paciente_nombre || null,
  paciente_rut: row.paciente_rut || null,
  medico_id: row.medico_id,
  medico_nombre: row.medico_nombre || null,
  empresa_id: row.empresa_id,
  tipo_examen: row.tipo_examen,
  categoria: row.categoria,
  fecha_examen: row.fecha_examen,
  laboratorio: row.laboratorio,
  estado: row.estado,
  observaciones: decryptText(row.observaciones_cifradas),
  documentos: row.documentos || [],
  creado_en: row.creado_en,
  actualizado_en: row.actualizado_en,
});

// GET /api/examenes (RF-3 / RF-4.1)
const listExams = async (req, res, next) => {
  try {
    const { paciente_id, q = '', estado = '' } = req.query;
    const params = [];
    const conditions = ['ex.activo = TRUE', 'p.activo = TRUE'];

    // RB-1 / RF-4.1: Paciente solo puede visualizar sus propios exámenes médicos
    if (req.user.rol === 'paciente') {
      params.push(req.user.id);
      conditions.push(`p.usuario_id = $${params.length}`);
    } else if (paciente_id) {
      params.push(paciente_id);
      conditions.push(`ex.paciente_id = $${params.length}`);
    }

    if (estado.trim()) {
      params.push(estado.trim().toLowerCase());
      conditions.push(`ex.estado = $${params.length}`);
    }

    if (q.trim()) {
      params.push(`%${q.trim().toLowerCase()}%`);
      const idx = params.length;
      conditions.push(
        `(LOWER(ex.tipo_examen) LIKE $${idx} OR LOWER(ex.categoria) LIKE $${idx} OR LOWER(COALESCE(ex.laboratorio, '')) LIKE $${idx} OR LOWER(p.nombres || ' ' || p.apellidos) LIKE $${idx} OR LOWER(p.rut) LIKE $${idx})`
      );
    }

    const result = await db.query(
      `SELECT ex.*,
              (p.nombres || ' ' || p.apellidos) AS paciente_nombre,
              p.rut AS paciente_rut,
              u.nombre_completo AS medico_nombre,
              COALESCE(
                json_agg(
                  jsonb_build_object(
                    'id', d.id,
                    'nombre_original', d.nombre_original,
                    'mime_type', d.mime_type,
                    'extension', d.extension,
                    'tamano_bytes', d.tamano_bytes,
                    'creado_en', d.creado_en
                  ) ORDER BY d.creado_en ASC
                ) FILTER (WHERE d.id IS NOT NULL AND d.activo = TRUE),
                '[]'
              ) AS documentos
       FROM examenes_medicos ex
       JOIN pacientes p ON p.id = ex.paciente_id
       LEFT JOIN usuarios u ON u.id = ex.medico_id
       LEFT JOIN documentos_medicos d ON d.examen_id = ex.id AND d.activo = TRUE
       WHERE ${conditions.join(' AND ')}
       GROUP BY ex.id, p.nombres, p.apellidos, p.rut, u.nombre_completo
       ORDER BY ex.fecha_examen DESC, ex.creado_en DESC`,
      params
    );

    return res.json({
      data: result.rows.map(formatExamRow),
      total: result.rowCount,
    });
  } catch (err) {
    return next(err);
  }
};

// GET /api/examenes/:id
const getExamById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `SELECT ex.*,
              p.usuario_id AS paciente_usuario_id,
              (p.nombres || ' ' || p.apellidos) AS paciente_nombre,
              p.rut AS paciente_rut,
              u.nombre_completo AS medico_nombre,
              COALESCE(
                json_agg(
                  jsonb_build_object(
                    'id', d.id,
                    'nombre_original', d.nombre_original,
                    'mime_type', d.mime_type,
                    'extension', d.extension,
                    'tamano_bytes', d.tamano_bytes,
                    'creado_en', d.creado_en
                  ) ORDER BY d.creado_en ASC
                ) FILTER (WHERE d.id IS NOT NULL AND d.activo = TRUE),
                '[]'
              ) AS documentos
       FROM examenes_medicos ex
       JOIN pacientes p ON p.id = ex.paciente_id
       LEFT JOIN usuarios u ON u.id = ex.medico_id
       LEFT JOIN documentos_medicos d ON d.examen_id = ex.id AND d.activo = TRUE
       WHERE ex.id = $1 AND ex.activo = TRUE AND p.activo = TRUE
       GROUP BY ex.id, p.usuario_id, p.nombres, p.apellidos, p.rut, u.nombre_completo`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Examen no encontrado',
        message: 'No se encontró el examen médico solicitado.',
      });
    }

    const row = result.rows[0];
    if (req.user.rol === 'paciente' && row.paciente_usuario_id !== req.user.id) {
      await logAudit({
        req,
        accion: 'ACCESO_DENEGADO_EXAMEN',
        entidad: 'examenes_medicos',
        entidadId: id,
        nivel: 'ALERT',
        detalle: { motivo: 'Paciente intentó acceder a un examen de otro paciente' },
      });
      return res.status(403).json({
        error: 'Acceso denegado',
        message: 'Solo puede visualizar sus propios exámenes médicos.',
      });
    }

    return res.json({ data: formatExamRow(row) });
  } catch (err) {
    return next(err);
  }
};

// POST /api/examenes (RF-3.1) - Médico o Administrador (permite múltiples archivos)
const createExam = async (req, res, next) => {
  const client = await db.getClient();
  try {
    const {
      paciente_id,
      tipo_examen,
      categoria = 'Laboratorio Clínico',
      fecha_examen,
      laboratorio = 'Laboratorio Central Cuidarte+',
      estado = 'disponible',
      observaciones = '',
    } = req.body;

    await client.query('BEGIN');

    const patRes = await client.query(
      'SELECT id, empresa_id, rut FROM pacientes WHERE id = $1 AND activo = TRUE',
      [paciente_id]
    );
    if (patRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Paciente no encontrado',
        message: 'Debe seleccionar un paciente registrado para crear un examen médico.',
      });
    }

    const examRes = await client.query(
      `INSERT INTO examenes_medicos
        (paciente_id, medico_id, empresa_id, tipo_examen, categoria, fecha_examen, laboratorio, estado, observaciones_cifradas)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        paciente_id,
        req.user.id,
        patRes.rows[0].empresa_id,
        tipo_examen.trim(),
        categoria.trim(),
        fecha_examen,
        laboratorio?.trim() || null,
        estado,
        encryptText(observaciones),
      ]
    );

    const exam = examRes.rows[0];
    const documentos = await saveEncryptedFiles(
      client,
      req.files,
      exam.id,
      req.user.id,
      req
    );

    await client.query('COMMIT');

    await logAudit({
      req,
      accion: 'CREAR_EXAMEN',
      entidad: 'examenes_medicos',
      entidadId: exam.id,
      nivel: 'INFO',
      detalle: {
        paciente_id,
        tipo_examen: exam.tipo_examen,
        archivos_adjuntos: documentos.length,
      },
    });

    return res.status(201).json({
      message: 'Examen médico registrado exitosamente.',
      data: formatExamRow({ ...exam, documentos }),
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

// PUT /api/examenes/:id (RF-3.2) - Editar datos del examen y opcionalmente adjuntar nuevos documentos
const updateExam = async (req, res, next) => {
  const client = await db.getClient();
  try {
    const { id } = req.params;
    const { tipo_examen, categoria, fecha_examen, laboratorio, estado, observaciones } =
      req.body;

    await client.query('BEGIN');

    const currentRes = await client.query(
      'SELECT * FROM examenes_medicos WHERE id = $1 AND activo = TRUE',
      [id]
    );
    if (currentRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Examen no encontrado',
        message: 'El examen médico indicado no existe o fue eliminado.',
      });
    }

    const current = currentRes.rows[0];
    const updatedRes = await client.query(
      `UPDATE examenes_medicos
       SET tipo_examen = $1,
           categoria = $2,
           fecha_examen = $3,
           laboratorio = $4,
           estado = $5,
           observaciones_cifradas = $6,
           actualizado_en = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        tipo_examen !== undefined ? tipo_examen.trim() : current.tipo_examen,
        categoria !== undefined ? categoria.trim() : current.categoria,
        fecha_examen || current.fecha_examen,
        laboratorio !== undefined ? laboratorio.trim() : current.laboratorio,
        estado || current.estado,
        observaciones !== undefined
          ? encryptText(observaciones)
          : current.observaciones_cifradas,
        id,
      ]
    );

    const addedDocs = await saveEncryptedFiles(
      client,
      req.files,
      id,
      req.user.id,
      req
    );

    const allDocsRes = await client.query(
      `SELECT id, nombre_original, mime_type, extension, tamano_bytes, creado_en
       FROM documentos_medicos
       WHERE examen_id = $1 AND activo = TRUE
       ORDER BY creado_en ASC`,
      [id]
    );

    await client.query('COMMIT');

    await logAudit({
      req,
      accion: 'EDITAR_EXAMEN',
      entidad: 'examenes_medicos',
      entidadId: id,
      nivel: 'INFO',
      detalle: {
        tipo_examen: updatedRes.rows[0].tipo_examen,
        nuevos_archivos: addedDocs.length,
      },
    });

    return res.json({
      message: 'Examen médico actualizado correctamente.',
      data: formatExamRow({ ...updatedRes.rows[0], documentos: allDocsRes.rows }),
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

// DELETE /api/examenes/:id (RF-3.3) - Eliminación lógica del examen y sus documentos
const deleteExam = async (req, res, next) => {
  const client = await db.getClient();
  try {
    const { id } = req.params;
    await client.query('BEGIN');

    const examRes = await client.query(
      `UPDATE examenes_medicos
       SET activo = FALSE, eliminado_en = NOW(), eliminado_por = $1, actualizado_en = NOW()
       WHERE id = $2 AND activo = TRUE
       RETURNING id, paciente_id, tipo_examen`,
      [req.user.id, id]
    );

    if (examRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Examen no encontrado',
        message: 'El examen no existe o ya fue eliminado.',
      });
    }

    await client.query(
      `UPDATE documentos_medicos
       SET activo = FALSE, eliminado_en = NOW(), eliminado_por = $1
       WHERE examen_id = $2 AND activo = TRUE`,
      [req.user.id, id]
    );

    await client.query('COMMIT');

    await logAudit({
      req,
      accion: 'ELIMINAR_EXAMEN',
      entidad: 'examenes_medicos',
      entidadId: id,
      nivel: 'WARN',
      detalle: {
        tipo_examen: examRes.rows[0].tipo_examen,
        tipo_eliminacion: 'logica',
      },
    });

    return res.json({
      message: 'Examen médico eliminado lógicamente con éxito.',
      data: examRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

module.exports = {
  listExams,
  getExamById,
  createExam,
  updateExam,
  deleteExam,
  saveEncryptedFiles,
};

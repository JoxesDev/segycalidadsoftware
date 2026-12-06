const fs = require('fs/promises');
const path = require('path');
const db = require('../config/db');
const config = require('../config/env');
const { decryptBuffer, sha256 } = require('../utils/crypto');
const { saveEncryptedFiles } = require('./examenes.controller');
const { logAudit } = require('../utils/audit');

// GET /api/documentos
const listDocuments = async (req, res, next) => {
  try {
    const { examen_id } = req.query;
    const params = [];
    const conditions = ['d.activo = TRUE', 'ex.activo = TRUE', 'p.activo = TRUE'];

    if (req.user.rol === 'paciente') {
      params.push(req.user.id);
      conditions.push(`p.usuario_id = $${params.length}`);
    }

    if (examen_id) {
      params.push(examen_id);
      conditions.push(`d.examen_id = $${params.length}`);
    }

    const result = await db.query(
      `SELECT d.id, d.examen_id, d.nombre_original, d.mime_type, d.extension,
              d.tamano_bytes, d.cifrado, d.creado_en,
              ex.tipo_examen, ex.fecha_examen,
              (p.nombres || ' ' || p.apellidos) AS paciente_nombre,
              p.rut AS paciente_rut
       FROM documentos_medicos d
       JOIN examenes_medicos ex ON ex.id = d.examen_id
       JOIN pacientes p ON p.id = ex.paciente_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY d.creado_en DESC`,
      params
    );

    return res.json({ data: result.rows, total: result.rowCount });
  } catch (err) {
    return next(err);
  }
};

// POST /api/documentos/examen/:examenId (RF-3.2, RF-4.3, RF-4.4)
const uploadDocuments = async (req, res, next) => {
  const client = await db.getClient();
  try {
    const { examenId } = req.params;
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: 'Archivo requerido',
        message: 'Debe adjuntar al menos un documento válido.',
      });
    }

    await client.query('BEGIN');

    const examRes = await client.query(
      'SELECT id FROM examenes_medicos WHERE id = $1 AND activo = TRUE',
      [examenId]
    );
    if (examRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Examen no encontrado',
        message: 'El examen médico indicado no existe.',
      });
    }

    const saved = await saveEncryptedFiles(
      client,
      req.files,
      examenId,
      req.user.id,
      req
    );

    await client.query('COMMIT');

    return res.status(201).json({
      message: `${saved.length} documento(s) cargado(s) y cifrado(s) correctamente.`,
      data: saved,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

// GET /api/documentos/:id/descargar (RF-4.2)
const downloadDocument = async (req, res, next) => {
  try {
    const { id } = req.params;
    const inline = req.query.inline === 'true';

    const docRes = await db.query(
      `SELECT d.*, p.usuario_id AS paciente_usuario_id, ex.id AS examen_id
       FROM documentos_medicos d
       JOIN examenes_medicos ex ON ex.id = d.examen_id
       JOIN pacientes p ON p.id = ex.paciente_id
       WHERE d.id = $1 AND d.activo = TRUE AND ex.activo = TRUE AND p.activo = TRUE`,
      [id]
    );

    if (docRes.rowCount === 0) {
      return res.status(404).json({
        error: 'Documento no encontrado',
        message: 'El documento solicitado no existe o fue eliminado.',
      });
    }

    const doc = docRes.rows[0];

    // Control estricto de acceso (RB-1, NFR-SEG-4)
    if (req.user.rol === 'paciente' && doc.paciente_usuario_id !== req.user.id) {
      await logAudit({
        req,
        accion: 'ACCESO_DENEGADO_DOCUMENTO',
        entidad: 'documentos_medicos',
        entidadId: id,
        nivel: 'ALERT',
        detalle: { motivo: 'Intento de descarga de documento ajeno' },
      });
      return res.status(403).json({
        error: 'Acceso denegado',
        message: 'No está autorizado para descargar este documento clínico.',
      });
    }

    // Protección contra Path Traversal
    const safeStorageName = path.basename(doc.nombre_storage);
    const fullPath = path.resolve(config.storageDir, safeStorageName);
    if (!fullPath.startsWith(config.storageDir)) {
      return res.status(400).json({ error: 'Ruta de almacenamiento inválida' });
    }

    let rawBytes;
    try {
      const diskBytes = await fs.readFile(fullPath);
      rawBytes = doc.cifrado ? decryptBuffer(diskBytes) : diskBytes;
    } catch (_err) {
      return res.status(404).json({
        error: 'Archivo no disponible',
        message: 'No fue posible recuperar el archivo desde el almacenamiento interno.',
      });
    }

    // Verificar integridad SHA-256
    if (doc.sha256_hash && sha256(rawBytes) !== doc.sha256_hash) {
      await logAudit({
        req,
        accion: 'INTEGRIDAD_DOCUMENTO_FALLIDA',
        entidad: 'documentos_medicos',
        entidadId: id,
        nivel: 'ALERT',
        detalle: { nombre: doc.nombre_original },
      });
      return res.status(500).json({
        error: 'Error de integridad',
        message: 'La verificación de integridad del documento ha fallado.',
      });
    }

    await logAudit({
      req,
      accion: inline ? 'VISUALIZAR_DOCUMENTO' : 'DESCARGAR_DOCUMENTO',
      entidad: 'documentos_medicos',
      entidadId: id,
      nivel: 'INFO',
      detalle: { nombre: doc.nombre_original, examen_id: doc.examen_id },
    });

    const safeFilename = doc.nombre_original.replace(/["\r\n]/g, '');
    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader(
      'Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename="${safeFilename}"`
    );

    return res.send(rawBytes);
  } catch (err) {
    return next(err);
  }
};

// DELETE /api/documentos/:id (RF-3.3) - Eliminación lógica
const deleteDocument = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `UPDATE documentos_medicos
       SET activo = FALSE, eliminado_en = NOW(), eliminado_por = $1
       WHERE id = $2 AND activo = TRUE
       RETURNING id, examen_id, nombre_original`,
      [req.user.id, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Documento no encontrado',
        message: 'El documento no existe o ya fue eliminado.',
      });
    }

    await logAudit({
      req,
      accion: 'ELIMINAR_DOCUMENTO',
      entidad: 'documentos_medicos',
      entidadId: id,
      nivel: 'WARN',
      detalle: {
        nombre: result.rows[0].nombre_original,
        examen_id: result.rows[0].examen_id,
        tipo_eliminacion: 'logica',
      },
    });

    return res.json({
      message: 'Documento eliminado lógicamente.',
      data: result.rows[0],
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listDocuments,
  uploadDocuments,
  downloadDocument,
  deleteDocument,
};

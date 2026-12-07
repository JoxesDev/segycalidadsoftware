const db = require('../config/db');
const { encryptText, decryptText } = require('../utils/crypto');
const { validateRut, formatRut } = require('../utils/rut');
const { logAudit } = require('../utils/audit');

const serializePatient = (row) => ({
  id: row.id,
  usuario_id: row.usuario_id,
  empresa_id: row.empresa_id,
  empresa_nombre: row.empresa_nombre || null,
  rut: row.rut,
  nombres: row.nombres,
  apellidos: row.apellidos,
  nombre_completo: `${row.nombres} ${row.apellidos}`.trim(),
  fecha_nacimiento: row.fecha_nacimiento,
  correo: row.correo,
  telefono: decryptText(row.telefono_cifrado),
  direccion: decryptText(row.direccion_cifrada),
  prevision: row.prevision,
  grupo_sanguineo: row.grupo_sanguineo,
  antecedentes: decryptText(row.antecedentes_cifrados),
  total_examenes: row.total_examenes !== undefined ? Number(row.total_examenes) : undefined,
  activo: row.activo,
  creado_en: row.creado_en,
  actualizado_en: row.actualizado_en,
});

// GET /api/pacientes (RF-2.2) - Médico o Administrador
const listPatients = async (req, res, next) => {
  try {
    const { q = '' } = req.query;
    const params = [];
    const conditions = ['p.activo = TRUE'];

    if (q.trim()) {
      const term = `%${q.trim().toLowerCase()}%`;
      const cleanTerm = `%${q.trim().replace(/[.-]/g, '').toLowerCase()}%`;
      params.push(term, cleanTerm);
      conditions.push(
        `(LOWER(p.nombres) LIKE $1 OR LOWER(p.apellidos) LIKE $1 OR LOWER(p.nombres || ' ' || p.apellidos) LIKE $1 OR LOWER(COALESCE(p.correo, '')) LIKE $1 OR LOWER(p.rut) LIKE $1 OR REPLACE(REPLACE(LOWER(p.rut), '.', ''), '-', '') LIKE $2)`
      );
    }

    const result = await db.query(
      `SELECT p.*, e.nombre AS empresa_nombre,
              COUNT(ex.id) FILTER (WHERE ex.activo = TRUE) AS total_examenes
       FROM pacientes p
       LEFT JOIN empresas e ON e.id = p.empresa_id
       LEFT JOIN examenes_medicos ex ON ex.paciente_id = p.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY p.id, e.nombre
       ORDER BY p.apellidos ASC, p.nombres ASC`,
      params
    );

    return res.json({
      data: result.rows.map(serializePatient),
      total: result.rowCount,
    });
  } catch (err) {
    return next(err);
  }
};

// GET /api/pacientes/:id (RF-2.5, NFR-USAB-4, RB-3)
const getPatientById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `SELECT p.*, e.nombre AS empresa_nombre
       FROM pacientes p
       LEFT JOIN empresas e ON e.id = p.empresa_id
       WHERE p.id = $1 AND p.activo = TRUE`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Paciente no encontrado',
        message: 'No se encontró un paciente activo con el identificador indicado.',
      });
    }

    const patientRow = result.rows[0];

    // RB-1: Si es paciente, solo puede ver su propia ficha
    if (req.user.rol === 'paciente' && patientRow.usuario_id !== req.user.id) {
      await logAudit({
        req,
        accion: 'ACCESO_DENEGADO_PACIENTE',
        entidad: 'pacientes',
        entidadId: id,
        nivel: 'ALERT',
        detalle: { motivo: 'Paciente intentó consultar ficha de otro paciente' },
      });
      return res.status(403).json({
        error: 'Acceso denegado',
        message: 'Solo puede consultar su propia ficha clínica.',
      });
    }

    // Incluir exámenes médicos activos y documentos del paciente (NFR-USAB-4)
    const examsRes = await db.query(
      `SELECT ex.id, ex.paciente_id, ex.medico_id, ex.empresa_id,
              ex.tipo_examen, ex.categoria, ex.fecha_examen, ex.laboratorio,
              ex.estado, ex.observaciones_cifradas, ex.creado_en, ex.actualizado_en,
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
       LEFT JOIN usuarios u ON u.id = ex.medico_id
       LEFT JOIN documentos_medicos d ON d.examen_id = ex.id AND d.activo = TRUE
       WHERE ex.paciente_id = $1 AND ex.activo = TRUE
       GROUP BY ex.id, u.nombre_completo
       ORDER BY ex.fecha_examen DESC, ex.creado_en DESC`,
      [id]
    );

    const examenes = examsRes.rows.map((ex) => ({
      id: ex.id,
      paciente_id: ex.paciente_id,
      medico_id: ex.medico_id,
      medico_nombre: ex.medico_nombre,
      empresa_id: ex.empresa_id,
      tipo_examen: ex.tipo_examen,
      categoria: ex.categoria,
      fecha_examen: ex.fecha_examen,
      laboratorio: ex.laboratorio,
      estado: ex.estado,
      observaciones: decryptText(ex.observaciones_cifradas),
      documentos: ex.documentos,
      creado_en: ex.creado_en,
      actualizado_en: ex.actualizado_en,
    }));

    return res.json({
      data: {
        ...serializePatient(patientRow),
        examenes,
      },
    });
  } catch (err) {
    return next(err);
  }
};

// POST /api/pacientes (RF-2.3) - Médico o Administrador
const createPatient = async (req, res, next) => {
  try {
    const {
      rut,
      nombres,
      apellidos,
      fecha_nacimiento,
      correo = null,
      telefono = null,
      direccion = null,
      prevision = 'FONASA',
      grupo_sanguineo = null,
      antecedentes = null,
      empresa_id,
    } = req.body;

    if (!validateRut(rut)) {
      return res.status(400).json({
        error: 'RUT inválido',
        message: 'El RUT ingresado no es válido según el algoritmo módulo 11.',
      });
    }
    const formattedRut = formatRut(rut);

    const targetEmpresaId = empresa_id || req.user.empresas?.[0]?.id || 1;

    // Vincular automáticamente si existe cuenta de usuario con el mismo RUT
    const linkedUser = await db.query(
      'SELECT id FROM usuarios WHERE rut = $1 AND activo = TRUE',
      [formattedRut]
    );
    const usuarioId = linkedUser.rows[0]?.id || null;

    const inserted = await db.query(
      `INSERT INTO pacientes
        (usuario_id, empresa_id, rut, nombres, apellidos, fecha_nacimiento, correo,
         telefono_cifrado, direccion_cifrada, prevision, grupo_sanguineo,
         antecedentes_cifrados, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        usuarioId,
        targetEmpresaId,
        formattedRut,
        nombres.trim(),
        apellidos.trim(),
        fecha_nacimiento,
        correo ? correo.trim().toLowerCase() : null,
        encryptText(telefono),
        encryptText(direccion),
        prevision,
        grupo_sanguineo,
        encryptText(antecedentes),
        req.user.id,
      ]
    );

    const patient = serializePatient(inserted.rows[0]);

    await logAudit({
      req,
      accion: 'CREAR_PACIENTE',
      entidad: 'pacientes',
      entidadId: patient.id,
      nivel: 'INFO',
      detalle: { rut: formattedRut, empresa_id: targetEmpresaId },
    });

    return res.status(201).json({
      message: 'Paciente registrado correctamente.',
      data: patient,
    });
  } catch (err) {
    return next(err);
  }
};

const resolveEmailUpdate = (correo, fallback) => {
  if (correo === undefined) return fallback;
  return correo ? correo.trim().toLowerCase() : null;
};

const resolveEncryptedUpdate = (value, fallback) =>
  value !== undefined ? encryptText(value) : fallback;

const buildPatientUpdateParams = (current, body, nextRut, id) => [
  nextRut,
  body.nombres !== undefined ? body.nombres.trim() : current.nombres,
  body.apellidos !== undefined ? body.apellidos.trim() : current.apellidos,
  body.fecha_nacimiento || current.fecha_nacimiento,
  resolveEmailUpdate(body.correo, current.correo),
  resolveEncryptedUpdate(body.telefono, current.telefono_cifrado),
  resolveEncryptedUpdate(body.direccion, current.direccion_cifrada),
  body.prevision ?? current.prevision,
  body.grupo_sanguineo ?? current.grupo_sanguineo,
  resolveEncryptedUpdate(body.antecedentes, current.antecedentes_cifrados),
  body.empresa_id || current.empresa_id,
  id,
];

// PUT /api/pacientes/:id (RF-2.4) - Médico o Administrador
const updatePatient = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existingRes = await db.query(
      'SELECT * FROM pacientes WHERE id = $1 AND activo = TRUE',
      [id]
    );
    if (existingRes.rowCount === 0) {
      return res.status(404).json({
        error: 'Paciente no encontrado',
        message: 'No se encontró el paciente solicitado.',
      });
    }

    const current = existingRes.rows[0];
    let nextRut = current.rut;
    if (req.body.rut && req.body.rut !== current.rut) {
      if (!validateRut(req.body.rut)) {
        return res.status(400).json({
          error: 'RUT inválido',
          message: 'El RUT ingresado no es válido.',
        });
      }
      nextRut = formatRut(req.body.rut);
    }

    const updated = await db.query(
      `UPDATE pacientes
       SET rut = $1,
           nombres = $2,
           apellidos = $3,
           fecha_nacimiento = $4,
           correo = $5,
           telefono_cifrado = $6,
           direccion_cifrada = $7,
           prevision = $8,
           grupo_sanguineo = $9,
           antecedentes_cifrados = $10,
           empresa_id = $11,
           actualizado_en = NOW()
       WHERE id = $12
       RETURNING *`,
      buildPatientUpdateParams(current, req.body, nextRut, id)
    );

    const patient = serializePatient(updated.rows[0]);

    await logAudit({
      req,
      accion: 'EDITAR_PACIENTE',
      entidad: 'pacientes',
      entidadId: id,
      nivel: 'INFO',
      detalle: { rut: patient.rut },
    });

    return res.json({
      message: 'Información del paciente actualizada correctamente.',
      data: patient,
    });
  } catch (err) {
    return next(err);
  }
};

// DELETE /api/pacientes/:id (RB-2) - Eliminación lógica solo Administrador
const deletePatient = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `UPDATE pacientes
       SET activo = FALSE, eliminado_en = NOW(), actualizado_en = NOW()
       WHERE id = $1 AND activo = TRUE
       RETURNING id, rut, nombres, apellidos`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Paciente no encontrado',
        message: 'El paciente no existe o ya fue eliminado.',
      });
    }

    await logAudit({
      req,
      accion: 'ELIMINAR_PACIENTE',
      entidad: 'pacientes',
      entidadId: id,
      nivel: 'WARN',
      detalle: { rut: result.rows[0].rut, tipo_eliminacion: 'logica' },
    });

    return res.json({
      message: 'Paciente eliminado lógicamente.',
      data: result.rows[0],
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listPatients,
  getPatientById,
  createPatient,
  updatePatient,
  deletePatient,
};

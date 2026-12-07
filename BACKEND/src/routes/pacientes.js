const express = require("express");
const { pool } = require("../db");
const validate = require("../middleware/validate");
const { pacienteSchema, updatePacienteSchema } = require("../validations/pacientes");
const { normalizeRut } = require("../utils/rut");
const {
  requireRole,
  authorizeClinicalAccess,
  recordAudit,
  buildDynamicUpdate,
  sendAuthError,
  sendServerError,
  createAdminDeleteHandler,
} = require("../utils/authHelper");

const router = express.Router();

const PACIENTE_UPDATE_FIELDS = [
  "rut",
  "primer_nombre",
  "apellido_paterno",
  "apellido_materno",
  "fecha_nacimiento",
  "sexo",
  "nacionalidad",
  "estado_civil",
  "email",
  "telefono",
  "direccion",
  "contacto_emergencia_nombre",
  "contacto_emergencia_telefono",
  "contacto_emergencia_relacion",
  "tipo_prevision",
  "tiene_convenio",
  "grupo_sanguineo",
  "alergias",
  "enfermedades_cronicas",
  "discapacidades",
  "observaciones_medicas_generales",
  "usuario_id",
];

function extractCreateValues(body) {
  return [
    normalizeRut(body.rut),
    body.primer_nombre,
    body.apellido_paterno,
    body.apellido_materno || null,
    body.fecha_nacimiento,
    body.sexo,
    body.nacionalidad || null,
    body.estado_civil || null,
    body.email,
    body.telefono || null,
    body.direccion || null,
    body.contacto_emergencia_nombre || null,
    body.contacto_emergencia_telefono || null,
    body.contacto_emergencia_relacion || null,
    body.tipo_prevision || null,
    Boolean(body.tiene_convenio),
    body.grupo_sanguineo || null,
    body.alergias || null,
    body.enfermedades_cronicas || null,
    body.discapacidades || null,
    body.observaciones_medicas_generales || null,
    body.usuario_id || null,
  ];
}

// Crear paciente (solo médico y admin)
router.post("/", validate(pacienteSchema), async (req, res) => {
  try {
    const authCheck = await requireRole(req, ["medico", "admin"]);
    if (authCheck.error) return sendAuthError(res, authCheck);

    const result = await pool.query(
      `INSERT INTO pacientes (
        rut, primer_nombre, apellido_paterno, apellido_materno,
        fecha_nacimiento, sexo, nacionalidad, estado_civil,
        email, telefono, direccion,
        contacto_emergencia_nombre, contacto_emergencia_telefono, contacto_emergencia_relacion,
        tipo_prevision, tiene_convenio,
        grupo_sanguineo, alergias, enfermedades_cronicas, discapacidades, observaciones_medicas_generales,
        usuario_id
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22) RETURNING *`,
      extractCreateValues(req.body)
    );

    const { primer_nombre, apellido_paterno, rut } = req.body;
    await recordAudit(
      authCheck.authUser?.usuarioId,
      `PACIENTES_CREAR: creó paciente ${primer_nombre} ${apellido_paterno} (RUT: ${rut})`
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      return res.status(400).json({
        error: "Error al crear paciente",
        glosa: "El RUT o email ya existe",
      });
    }
    return sendServerError(res, err, "Error al crear paciente");
  }
});

// Listar pacientes (médico y admin)
router.get("/", async (req, res) => {
  try {
    const authCheck = await requireRole(req, ["medico", "admin"]);
    if (authCheck.error) return sendAuthError(res, authCheck);

    const result = await pool.query(
      `SELECT p.*, u.nombre_usuario
       FROM pacientes p
       LEFT JOIN usuarios u ON u.id = p.usuario_id
       ORDER BY p.id DESC`
    );

    return res.json(result.rows);
  } catch (err) {
    return sendServerError(res, err, "Error al listar pacientes");
  }
});

// Buscar paciente por RUT (médico y admin)
router.get("/buscar/rut/:rut", async (req, res) => {
  try {
    const authCheck = await requireRole(req, ["medico", "admin"]);
    if (authCheck.error) return sendAuthError(res, authCheck);

    const normalizedRut = normalizeRut(req.params.rut);
    const result = await pool.query(
      `SELECT p.*, u.nombre_usuario
       FROM pacientes p
       LEFT JOIN usuarios u ON u.id = p.usuario_id
       WHERE p.rut = $1`,
      [normalizedRut]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No encontrado" });
    }
    return res.json(result.rows[0]);
  } catch (err) {
    return sendServerError(res, err, "Error al buscar paciente");
  }
});

// Obtener paciente por ID (médico, admin y paciente - solo sus propios datos)
router.get("/:id", async (req, res) => {
  try {
    const access = await authorizeClinicalAccess(
      req,
      req.params.id,
      "Solo puede ver sus propios datos"
    );
    if (access.error) return sendAuthError(res, access);

    const result = await pool.query(
      `SELECT p.*, u.nombre_usuario
       FROM pacientes p
       LEFT JOIN usuarios u ON u.id = p.usuario_id
       WHERE p.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No encontrado" });
    }
    return res.json(result.rows[0]);
  } catch (err) {
    return sendServerError(res, err, "Error al obtener paciente");
  }
});

// Actualizar paciente (médico, admin y paciente - solo sus propios datos)
router.put("/:id", validate(updatePacienteSchema), async (req, res) => {
  try {
    const access = await authorizeClinicalAccess(
      req,
      req.params.id,
      "Solo puede actualizar sus propios datos"
    );
    if (access.error) return sendAuthError(res, access);

    const { updateFields, updateValues, nextParamIndex } = buildDynamicUpdate(
      req.body,
      PACIENTE_UPDATE_FIELDS,
      { rut: normalizeRut }
    );

    if (updateFields.length === 0) {
      return res.status(400).json({
        error: "Error de validación",
        glosa: "Debe proporcionar al menos un campo para actualizar",
      });
    }

    updateValues.push(req.params.id);
    const result = await pool.query(
      `UPDATE pacientes SET ${updateFields.join(", ")} WHERE id=$${nextParamIndex} RETURNING *`,
      updateValues
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No encontrado" });
    }

    await recordAudit(
      access.authUser?.usuarioId,
      `PACIENTES_ACTUALIZAR: actualizó paciente ID ${req.params.id}`
    );

    return res.json(result.rows[0]);
  } catch (err) {
    return sendServerError(res, err, "Error al actualizar paciente");
  }
});

// Eliminar paciente (solo admin)
router.delete(
  "/:id",
  createAdminDeleteHandler({
    table: "pacientes",
    auditPrefix: "PACIENTES_ELIMINAR",
    entityLabel: "paciente",
    errorTitle: "Error al eliminar paciente",
  })
);

module.exports = router;

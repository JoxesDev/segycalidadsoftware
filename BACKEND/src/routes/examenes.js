const express = require("express");
const { pool } = require("../db");
const validate = require("../middleware/validate");
const { examenMedicoSchema, updateExamenMedicoSchema } = require("../validations/examenes");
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

const EXAMEN_SELECT_BASE = `
  SELECT
    em.*,
    tem.nombre AS tipo_examen_nombre,
    p.rut AS paciente_rut,
    p.primer_nombre AS paciente_primer_nombre,
    p.apellido_paterno AS paciente_apellido_paterno,
    p.apellido_materno AS paciente_apellido_materno,
    COALESCE(COUNT(de.id), 0) AS documentos_count,
    CASE WHEN COUNT(de.id) > 0 THEN true ELSE false END AS tiene_documentos
  FROM examen_medico em
  JOIN tipo_examen_medico tem ON tem.id = em.tipo_examen_medico_id
  JOIN pacientes p ON p.id = em.paciente_id
  LEFT JOIN documentos_examen de ON de.examen_medico_id = em.id
`;

const EXAMEN_GROUP_BY =
  "GROUP BY em.id, tem.nombre, p.rut, p.primer_nombre, p.apellido_paterno, p.apellido_materno";

const EXAMEN_UPDATE_FIELDS = [
  "tipo_examen_medico_id",
  "paciente_id",
  "diagnosis",
  "tratamiento",
  "observaciones",
  "notas",
];

// Crear examen médico (solo médico y admin)
router.post("/", validate(examenMedicoSchema), async (req, res) => {
  try {
    const authCheck = await requireRole(req, ["medico", "admin"]);
    if (authCheck.error) return sendAuthError(res, authCheck);

    const {
      tipo_examen_medico_id,
      paciente_id,
      diagnosis,
      tratamiento,
      observaciones,
      notas,
    } = req.body;

    const result = await pool.query(
      `INSERT INTO examen_medico (
        tipo_examen_medico_id, paciente_id, diagnosis, tratamiento, observaciones, notas
      ) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [
        tipo_examen_medico_id,
        paciente_id,
        diagnosis || null,
        tratamiento || null,
        observaciones || null,
        notas || null,
      ]
    );

    await recordAudit(
      authCheck.authUser?.usuarioId,
      `EXAMENES_CREAR: creó examen médico ID ${result.rows[0].id} para paciente ID ${paciente_id}`
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return sendServerError(res, err, "Error al crear examen médico");
  }
});

// Listar exámenes médicos (médico, admin y paciente)
router.get("/", async (req, res) => {
  try {
    const access = await authorizeClinicalAccess(
      req,
      null,
      "No tiene permisos para realizar esta acción"
    );
    if (access.error) return sendAuthError(res, access);

    const queryParams = [];
    let whereClause = "";
    if (access.isPaciente) {
      whereClause = "WHERE em.paciente_id = $1";
      queryParams.push(access.ownPacienteId);
    }

    const result = await pool.query(
      `${EXAMEN_SELECT_BASE} ${whereClause} ${EXAMEN_GROUP_BY} ORDER BY em.created_at DESC`,
      queryParams
    );

    return res.json(result.rows);
  } catch (err) {
    return sendServerError(res, err, "Error al listar exámenes médicos");
  }
});

// Obtener exámenes médicos por paciente (médico, admin y paciente)
router.get("/paciente/:paciente_id", async (req, res) => {
  try {
    const access = await authorizeClinicalAccess(
      req,
      req.params.paciente_id,
      "Solo puede ver sus propios exámenes"
    );
    if (access.error) return sendAuthError(res, access);

    const result = await pool.query(
      `${EXAMEN_SELECT_BASE} WHERE em.paciente_id = $1 ${EXAMEN_GROUP_BY} ORDER BY em.created_at DESC`,
      [req.params.paciente_id]
    );

    return res.json(result.rows);
  } catch (err) {
    return sendServerError(res, err, "Error al obtener exámenes médicos");
  }
});

// Obtener examen médico por ID (médico, admin y paciente)
router.get("/:id", async (req, res) => {
  try {
    const access = await authorizeClinicalAccess(
      req,
      null,
      "Solo puede ver sus propios exámenes"
    );
    if (access.error) return sendAuthError(res, access);

    const queryParams = [req.params.id];
    let whereClause = "WHERE em.id = $1";
    if (access.isPaciente) {
      whereClause += " AND em.paciente_id = $2";
      queryParams.push(access.ownPacienteId);
    }

    const result = await pool.query(
      `${EXAMEN_SELECT_BASE} ${whereClause} ${EXAMEN_GROUP_BY}`,
      queryParams
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "No encontrado",
        glosa: "El examen no existe o no tiene permisos para verlo",
      });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    return sendServerError(res, err, "Error al obtener examen médico");
  }
});

// Actualizar examen médico (médico y admin)
router.put("/:id", validate(updateExamenMedicoSchema), async (req, res) => {
  try {
    const authCheck = await requireRole(req, ["medico", "admin"]);
    if (authCheck.error) return sendAuthError(res, authCheck);

    const { updateFields, updateValues, nextParamIndex } = buildDynamicUpdate(
      req.body,
      EXAMEN_UPDATE_FIELDS
    );

    if (updateFields.length === 0) {
      return res.status(400).json({
        error: "Error de validación",
        glosa: "Debe proporcionar al menos un campo para actualizar",
      });
    }

    updateValues.push(req.params.id);
    const result = await pool.query(
      `UPDATE examen_medico SET ${updateFields.join(", ")} WHERE id=$${nextParamIndex} RETURNING *`,
      updateValues
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No encontrado" });
    }

    await recordAudit(
      authCheck.authUser?.usuarioId,
      `EXAMENES_ACTUALIZAR: actualizó examen médico ID ${req.params.id}`
    );

    return res.json(result.rows[0]);
  } catch (err) {
    return sendServerError(res, err, "Error al actualizar examen médico");
  }
});

// Eliminar examen médico (solo admin)
router.delete(
  "/:id",
  createAdminDeleteHandler({
    table: "examen_medico",
    auditPrefix: "EXAMENES_ELIMINAR",
    entityLabel: "examen médico",
    errorTitle: "Error al eliminar examen médico",
  })
);

module.exports = router;

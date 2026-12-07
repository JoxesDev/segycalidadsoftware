const express = require("express");
const multer = require("multer");
const { pool } = require("../db");
const {
  requireRole,
  authorizeClinicalAccess,
  recordAudit,
  sendAuthError,
  sendServerError,
  createAdminDeleteHandler,
} = require("../utils/authHelper");

const router = express.Router();

// Límite estricto de 5 MB (cumple umbral seguro S5693 < 8 MB) y validación MIME PDF
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5242880,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Solo se permiten archivos PDF"), false);
    }
  },
});

// Subir documentos de examen (médico y admin)
router.post("/", upload.array("documentos", 10), async (req, res) => {
  try {
    const authCheck = await requireRole(req, ["medico", "admin"]);
    if (authCheck.error) return sendAuthError(res, authCheck);

    const { examen_medico_id, paciente_id } = req.body;
    if (!examen_medico_id || !paciente_id) {
      return res.status(400).json({
        error: "Error de validación",
        glosa: "examen_medico_id y paciente_id son requeridos",
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: "Error de validación",
        glosa: "Debe subir al menos un documento",
      });
    }

    const documentos = [];
    for (const file of req.files) {
      const result = await pool.query(
        `INSERT INTO documentos_examen (
          examen_medico_id, paciente_id, documento, nombre_archivo
        ) VALUES ($1, $2, $3, $4) RETURNING id, nombre_archivo, created_at`,
        [examen_medico_id, paciente_id, file.buffer, file.originalname]
      );
      documentos.push(result.rows[0]);
    }

    await recordAudit(
      authCheck.authUser?.usuarioId,
      `DOCUMENTOS_CREAR: subió ${documentos.length} documento(s) para examen ID ${examen_medico_id}`
    );

    return res.status(201).json({ documentos });
  } catch (err) {
    return sendServerError(res, err, "Error al subir documentos");
  }
});

// Obtener documentos de un examen (médico, admin y paciente)
router.get("/examen/:examen_id", async (req, res) => {
  try {
    const access = await authorizeClinicalAccess(
      req,
      null,
      "Solo puede ver sus propios documentos"
    );
    if (access.error) return sendAuthError(res, access);

    if (access.isPaciente) {
      const examenResult = await pool.query(
        `SELECT em.paciente_id, p.usuario_id
         FROM examen_medico em
         JOIN pacientes p ON p.id = em.paciente_id
         WHERE em.id = $1`,
        [req.params.examen_id]
      );
      if (
        examenResult.rows.length === 0 ||
        examenResult.rows[0].usuario_id !== access.authUser.usuarioId
      ) {
        return res.status(403).json({
          error: "No autorizado",
          glosa: "Solo puede ver sus propios documentos",
        });
      }
    }

    const result = await pool.query(
      `SELECT id, nombre_archivo, created_at
       FROM documentos_examen
       WHERE examen_medico_id = $1
       ORDER BY created_at DESC`,
      [req.params.examen_id]
    );

    return res.json(result.rows);
  } catch (err) {
    return sendServerError(res, err, "Error al obtener documentos");
  }
});

// Descargar documento (médico, admin y paciente)
router.get("/:id", async (req, res) => {
  try {
    const access = await authorizeClinicalAccess(
      req,
      null,
      "Solo puede ver sus propios documentos"
    );
    if (access.error) return sendAuthError(res, access);

    const docResult = await pool.query(
      `SELECT de.*, em.paciente_id, p.usuario_id
       FROM documentos_examen de
       JOIN examen_medico em ON em.id = de.examen_medico_id
       JOIN pacientes p ON p.id = em.paciente_id
       WHERE de.id = $1`,
      [req.params.id]
    );

    if (docResult.rows.length === 0) {
      return res.status(404).json({ error: "No encontrado" });
    }

    const documento = docResult.rows[0];
    if (access.isPaciente && documento.usuario_id !== access.authUser.usuarioId) {
      return res.status(403).json({
        error: "No autorizado",
        glosa: "Solo puede ver sus propios documentos",
      });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${documento.nombre_archivo}"`
    );
    return res.send(documento.documento);
  } catch (err) {
    return sendServerError(res, err, "Error al descargar documento");
  }
});

// Eliminar documento (solo admin)
router.delete(
  "/:id",
  createAdminDeleteHandler({
    table: "documentos_examen",
    auditPrefix: "DOCUMENTOS_ELIMINAR",
    entityLabel: "documento",
    errorTitle: "Error al eliminar documento",
  })
);

module.exports = router;

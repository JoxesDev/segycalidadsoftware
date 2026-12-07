const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { pool } = require("../db");

const EPHEMERAL_FALLBACK = crypto.randomBytes(32).toString("hex");
const getJwtSecret = () => process.env.JWT_SECRET || EPHEMERAL_FALLBACK;

function getUserFromAuthHeader(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return null;
  try {
    const token = auth.substring(7);
    return jwt.verify(token, getJwtSecret());
  } catch {
    return null;
  }
}

async function getUserRoles(usuarioId) {
  const result = await pool.query(
    `SELECT r.nombre
     FROM usuario_roles ur
     JOIN roles r ON r.id = ur.rol_id
     WHERE ur.usuario_id = $1`,
    [usuarioId]
  );
  return result.rows.map((r) => r.nombre);
}

async function requireRole(req, allowedRoles) {
  const authUser = getUserFromAuthHeader(req);
  if (!authUser) {
    return { error: "No autorizado", status: 401 };
  }
  try {
    const userRoles = await getUserRoles(authUser.usuarioId);
    const hasRole = allowedRoles.some((role) => userRoles.includes(role));
    if (!hasRole) {
      return { error: "No autorizado", status: 403 };
    }
    return { authUser, userRoles };
  } catch {
    return { error: "Error al verificar roles", status: 500 };
  }
}

async function getPacienteIdForUser(usuarioId) {
  const res = await pool.query(
    "SELECT id FROM pacientes WHERE usuario_id = $1",
    [usuarioId]
  );
  return res.rows.length > 0 ? res.rows[0].id : null;
}

async function authorizeClinicalAccess(req, targetPacienteId, deniedGlosa) {
  const authUser = getUserFromAuthHeader(req);
  if (!authUser) {
    return { status: 401, error: "No autorizado", glosa: "Token inválido" };
  }

  const userRoles = await getUserRoles(authUser.usuarioId);
  const isMedicoOrAdmin =
    userRoles.includes("medico") || userRoles.includes("admin");
  const isPaciente = userRoles.includes("paciente") && !isMedicoOrAdmin;

  if (!isMedicoOrAdmin && !isPaciente) {
    return {
      status: 403,
      error: "No autorizado",
      glosa: "No tiene permisos para realizar esta acción",
    };
  }

  if (isPaciente) {
    const ownPacienteId = await getPacienteIdForUser(authUser.usuarioId);
    if (!ownPacienteId) {
      return {
        status: 404,
        error: "Paciente no encontrado",
        glosa: "No se encontró información de paciente asociada a su cuenta",
      };
    }
    if (
      targetPacienteId !== null &&
      targetPacienteId !== undefined &&
      ownPacienteId.toString() !== targetPacienteId.toString()
    ) {
      return { status: 403, error: "No autorizado", glosa: deniedGlosa };
    }
    return { authUser, userRoles, isPaciente: true, ownPacienteId };
  }

  return { authUser, userRoles, isPaciente: false, ownPacienteId: null };
}

async function recordAudit(usuarioId, accion) {
  await pool.query("INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)", [
    usuarioId || null,
    accion,
  ]);
}

function buildDynamicUpdate(body, allowedFields, transforms = {}) {
  const updateFields = [];
  const updateValues = [];
  let paramIndex = 1;

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updateFields.push(`${field}=$${paramIndex}`);
      paramIndex += 1;
      const transform = transforms[field];
      updateValues.push(transform ? transform(body[field]) : body[field]);
    }
  }

  return { updateFields, updateValues, nextParamIndex: paramIndex };
}

const STATIC_DELETE_QUERIES = {
  documentos_examen: "DELETE FROM documentos_examen WHERE id=$1 RETURNING *",
  examen_medico: "DELETE FROM examen_medico WHERE id=$1 RETURNING *",
  pacientes: "DELETE FROM pacientes WHERE id=$1 RETURNING *",
};

function sendAuthError(
  res,
  authResult,
  fallbackGlosa = "No tiene permisos para realizar esta acción"
) {
  return res.status(authResult.status).json({
    error: authResult.error,
    glosa: authResult.glosa || fallbackGlosa,
  });
}

function sendServerError(res, err, errorTitle) {
  console.error(err);
  return res.status(500).json({
    error: errorTitle,
    glosa: err.message || err.toString(),
  });
}

function createAdminDeleteHandler({
  table,
  auditPrefix,
  entityLabel,
  errorTitle,
}) {
  const deleteSql = STATIC_DELETE_QUERIES[table];
  if (!deleteSql) {
    throw new Error(`Tabla no permitida para eliminación: ${table}`);
  }
  return async (req, res) => {
    try {
      const authCheck = await requireRole(req, ["admin"]);
      if (authCheck.error) {
        return sendAuthError(res, authCheck);
      }
      const result = await pool.query(deleteSql, [req.params.id]);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: "No encontrado" });
      }
      await recordAudit(
        authCheck.authUser?.usuarioId,
        `${auditPrefix}: eliminó ${entityLabel} ID ${req.params.id}`
      );
      return res.json({ deleted: true });
    } catch (err) {
      return sendServerError(res, err, errorTitle);
    }
  };
}

module.exports = {
  getJwtSecret,
  getUserFromAuthHeader,
  getUserRoles,
  requireRole,
  getPacienteIdForUser,
  authorizeClinicalAccess,
  recordAudit,
  buildDynamicUpdate,
  sendAuthError,
  sendServerError,
  createAdminDeleteHandler,
};

const express = require("express");
const { pool } = require("../db");
const validate = require("../middleware/validate");
const { createUserSchema, updateUserSchema } = require("../validations/users");
const {
  getUserFromAuthHeader,
  getUserRoles,
  recordAudit,
} = require("../utils/authHelper");

const router = express.Router();

async function isEmpresaAdmin(usuarioId, empresaId) {
  const result = await pool.query(
    `SELECT eu.rol_id, r.nombre AS rol_nombre
     FROM empresa_usuarios eu
     LEFT JOIN roles r ON r.id = eu.rol_id
     WHERE eu.usuario_id = $1 AND eu.empresa_id = $2`,
    [usuarioId, empresaId]
  );
  if (result.rows.length === 0) return { found: false, isAdmin: false };
  const { rol_id: rolId, rol_nombre: rolNombre } = result.rows[0];
  return {
    found: true,
    isAdmin: rolId === 1 || rolNombre === "admin" || rolNombre === "administrador",
  };
}

async function applyUserBaseUpdate(userId, { nombre_usuario, contrasena_hash, correo }) {
  const updateFields = [];
  const updateValues = [];
  let idx = 1;

  if (nombre_usuario !== undefined) {
    updateFields.push(`nombre_usuario=$${idx++}`);
    updateValues.push(nombre_usuario);
  }
  if (contrasena_hash !== undefined) {
    updateFields.push(`contrasena=$${idx++}`);
    updateValues.push(contrasena_hash);
  }
  if (correo !== undefined) {
    updateFields.push(`correo=$${idx++}`);
    updateValues.push(correo);
  }

  if (updateFields.length === 0) return { updated: true, notFound: false };

  updateValues.push(userId);
  const result = await pool.query(
    `UPDATE usuarios SET ${updateFields.join(", ")} WHERE id=$${idx} RETURNING id, nombre_usuario, correo, created_at`,
    updateValues
  );
  return { updated: true, notFound: result.rows.length === 0 };
}

async function validateEmpresaRoleChange(authUser, targetId, rolId) {
  if (rolId === undefined) return null;

  if (authUser.usuarioId && Number(authUser.usuarioId) === Number(targetId)) {
    return {
      status: 400,
      error: "No se puede cambiar el rol",
      glosa: "No puedes cambiar tu propio rol",
    };
  }

  const usuarioActual = await pool.query(
    `SELECT eu.rol_id
     FROM empresa_usuarios eu
     WHERE eu.usuario_id = $1 AND eu.empresa_id = $2`,
    [targetId, authUser.empresaId]
  );

  if (usuarioActual.rows.length > 0 && usuarioActual.rows[0].rol_id === 1 && rolId !== 1) {
    const adminCount = await pool.query(
      `SELECT COUNT(*) AS count
       FROM empresa_usuarios
       WHERE empresa_id = $1 AND rol_id = 1`,
      [authUser.empresaId]
    );
    if (Number.parseInt(adminCount.rows[0].count, 10) === 1) {
      return {
        status: 400,
        error: "No se puede cambiar el rol",
        glosa: "No se puede cambiar el rol del único administrador de la empresa",
      };
    }
  }
  return null;
}

function validateMedicoUpdatePermissions(authUser, targetId, userRoles, rolId) {
  const isAdmin = userRoles.includes("admin") || userRoles.includes("administrador");
  const isAdminOrMedico = isAdmin || userRoles.includes("medico");
  const isPaciente = userRoles.includes("paciente") && !isAdminOrMedico;
  const isSelf = Number(authUser.usuarioId) === Number(targetId);

  if (isPaciente && !isSelf) {
    return { status: 403, glosa: "Solo puede actualizar sus propios datos" };
  }
  if (isPaciente && rolId !== undefined) {
    return { status: 403, glosa: "No puede cambiar su rol" };
  }
  if (!isAdmin && !isSelf) {
    return { status: 403, glosa: "Solo los administradores pueden editar otros usuarios" };
  }
  if (rolId !== undefined && !isAdminOrMedico) {
    return { status: 403, glosa: "No tiene permisos para cambiar roles" };
  }
  return { isAdminOrMedico };
}

router.post("/", validate(createUserSchema), async (req, res) => {
  const { nombre_usuario, contrasena_hash, correo, rol_id } = req.body;
  try {
    const authUser = getUserFromAuthHeader(req);
    if (!authUser) {
      return res.status(401).json({ error: "No autorizado", glosa: "Token inválido" });
    }

    const result = await pool.query(
      "INSERT INTO usuarios (nombre_usuario, contrasena, correo) VALUES ($1, $2, $3) RETURNING id, nombre_usuario, correo, created_at",
      [nombre_usuario, contrasena_hash, correo]
    );
    const newUser = result.rows[0];

    if (authUser.empresaId && rol_id) {
      await pool.query(
        "INSERT INTO empresa_usuarios (empresa_id, usuario_id, rol_id) VALUES ($1, $2, $3)",
        [authUser.empresaId, newUser.id, rol_id]
      );
    } else if (rol_id) {
      await pool.query(
        "INSERT INTO usuario_roles (usuario_id, rol_id) VALUES ($1, $2)",
        [newUser.id, rol_id]
      );
    }

    const rolSuffix = rol_id ? ` con rol ${rol_id}` : "";
    await recordAudit(
      authUser?.usuarioId,
      `USUARIOS_CREAR: creó usuario ${nombre_usuario}${rolSuffix}`
    );

    return res.status(201).json(newUser);
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error al crear usuario",
      glosa: err.message || err.toString(),
    });
  }
});

router.get("/", async (req, res) => {
  try {
    const authUser = getUserFromAuthHeader(req);
    if (!authUser) {
      return res.status(401).json({ error: "No autorizado", glosa: "Token inválido" });
    }

    let isAdmin = false;
    if (authUser.empresaId) {
      const check = await isEmpresaAdmin(authUser.usuarioId, authUser.empresaId);
      isAdmin = check.isAdmin;
    } else {
      const userRoles = await getUserRoles(authUser.usuarioId);
      isAdmin = userRoles.includes("admin") || userRoles.includes("administrador");
    }

    if (!isAdmin) {
      return res.status(403).json({
        error: "No autorizado",
        glosa: "Solo los administradores pueden listar todos los usuarios",
      });
    }

    const result = authUser.empresaId
      ? await pool.query(
          `SELECT u.id, u.nombre_usuario, u.correo, u.created_at,
                  r.nombre AS rol_nombre, r.nombre AS rol
           FROM usuarios u
           LEFT JOIN empresa_usuarios eu ON eu.usuario_id = u.id AND eu.empresa_id = $1
           LEFT JOIN roles r ON r.id = eu.rol_id
           ORDER BY u.id DESC`,
          [authUser.empresaId]
        )
      : await pool.query(
          `SELECT u.id, u.nombre_usuario, u.correo, u.created_at,
                  r.nombre AS rol_nombre, r.nombre AS rol
           FROM usuarios u
           LEFT JOIN usuario_roles ur ON ur.usuario_id = u.id
           LEFT JOIN roles r ON r.id = ur.rol_id
           ORDER BY u.id DESC`
        );

    return res.json(result.rows);
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error al listar usuarios",
      glosa: err.message || err.toString(),
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const authUser = getUserFromAuthHeader(req);
    if (!authUser) {
      return res.status(401).json({ error: "No autorizado", glosa: "Token inválido" });
    }

    if (authUser.empresaId) {
      const result = await pool.query(
        `SELECT u.id, u.nombre_usuario, u.correo, u.created_at, eu.rol_id, r.nombre AS rol_nombre
         FROM usuarios u
         INNER JOIN empresa_usuarios eu ON eu.usuario_id = u.id AND eu.empresa_id = $2
         LEFT JOIN roles r ON r.id = eu.rol_id
         WHERE u.id = $1 AND eu.empresa_id = $2`,
        [req.params.id, authUser.empresaId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "No encontrado" });
      }

      const usuario = result.rows[0];
      if (usuario.rol_id === 1) {
        const adminCount = await pool.query(
          "SELECT COUNT(*) AS count FROM empresa_usuarios WHERE empresa_id = $1 AND rol_id = 1",
          [authUser.empresaId]
        );
        usuario.es_unico_administrador = Number.parseInt(adminCount.rows[0].count, 10) === 1;
      } else {
        usuario.es_unico_administrador = false;
      }
      return res.json(usuario);
    }

    const userRoles = await getUserRoles(authUser.usuarioId);
    const isAdminOrMedico = userRoles.includes("admin") || userRoles.includes("medico");
    const isPaciente = userRoles.includes("paciente") && !isAdminOrMedico;

    if (isPaciente && Number(authUser.usuarioId) !== Number(req.params.id)) {
      return res.status(403).json({
        error: "No autorizado",
        glosa: "Solo puede ver sus propios datos",
      });
    }

    const result = await pool.query(
      `SELECT u.id, u.nombre_usuario, u.correo, u.created_at, ur.rol_id, r.nombre AS rol_nombre
       FROM usuarios u
       LEFT JOIN usuario_roles ur ON ur.usuario_id = u.id
       LEFT JOIN roles r ON r.id = ur.rol_id
       WHERE u.id = $1
       LIMIT 1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No encontrado" });
    }

    const usuario = result.rows[0];
    usuario.es_unico_administrador = false;
    return res.json(usuario);
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error al obtener usuario",
      glosa: err.message || err.toString(),
    });
  }
});

router.put("/:id", validate(updateUserSchema), async (req, res) => {
  const { nombre_usuario, contrasena_hash, correo, rol_id } = req.body;
  try {
    const authUser = getUserFromAuthHeader(req);
    if (!authUser) {
      return res.status(401).json({ error: "No autorizado", glosa: "Token inválido" });
    }

    const payload = { nombre_usuario, contrasena_hash, correo, rol_id };
    if (authUser.empresaId) {
      return await updateUsuarioEmpresa(req, res, authUser, payload);
    }
    return await updateUsuarioSistemaMedico(req, res, authUser, payload);
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error al actualizar usuario",
      glosa: err.message || err.toString(),
    });
  }
});

async function updateUsuarioEmpresa(req, res, authUser, payload) {
  try {
    const { found, isAdmin } = await isEmpresaAdmin(authUser.usuarioId, authUser.empresaId);
    if (!found || !isAdmin) {
      return res.status(403).json({
        error: "No autorizado",
        glosa: "Solo los administradores pueden editar usuarios",
      });
    }

    const roleErr = await validateEmpresaRoleChange(authUser, req.params.id, payload.rol_id);
    if (roleErr) {
      return res.status(roleErr.status).json({ error: roleErr.error, glosa: roleErr.glosa });
    }

    const baseRes = await applyUserBaseUpdate(req.params.id, payload);
    if (baseRes.notFound) {
      return res.status(404).json({ error: "No encontrado" });
    }

    if (payload.rol_id !== undefined) {
      await pool.query(
        "UPDATE empresa_usuarios SET rol_id = $1 WHERE usuario_id = $2 AND empresa_id = $3",
        [payload.rol_id, req.params.id, authUser.empresaId]
      );
    }

    const usuarioResult = await pool.query(
      `SELECT u.id, u.nombre_usuario, u.correo, u.created_at, eu.rol_id, r.nombre AS rol_nombre
       FROM usuarios u
       LEFT JOIN empresa_usuarios eu ON eu.usuario_id = u.id AND eu.empresa_id = $2
       LEFT JOIN roles r ON r.id = eu.rol_id
       WHERE u.id = $1`,
      [req.params.id, authUser.empresaId]
    );

    const rolMsg = payload.rol_id === undefined ? "" : ` y rol a ${payload.rol_id}`;
    await recordAudit(
      authUser?.usuarioId,
      `USUARIOS_ACTUALIZAR: actualizó usuario ID ${req.params.id}${rolMsg}`
    );

    return res.json(usuarioResult.rows[0]);
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error al actualizar usuario",
      glosa: err.message || err.toString(),
    });
  }
}

async function updateUsuarioSistemaMedico(req, res, authUser, payload) {
  try {
    const userRoles = await getUserRoles(authUser.usuarioId);
    const perm = validateMedicoUpdatePermissions(
      authUser,
      req.params.id,
      userRoles,
      payload.rol_id
    );
    if (perm.status) {
      return res.status(perm.status).json({ error: "No autorizado", glosa: perm.glosa });
    }

    const baseRes = await applyUserBaseUpdate(req.params.id, payload);
    if (baseRes.notFound) {
      return res.status(404).json({ error: "No encontrado" });
    }

    if (payload.rol_id !== undefined && perm.isAdminOrMedico) {
      await pool.query("DELETE FROM usuario_roles WHERE usuario_id = $1", [req.params.id]);
      await pool.query("INSERT INTO usuario_roles (usuario_id, rol_id) VALUES ($1, $2)", [
        req.params.id,
        payload.rol_id,
      ]);
    }

    const usuarioResult = await pool.query(
      `SELECT u.id, u.nombre_usuario, u.correo, u.created_at, ur.rol_id, r.nombre AS rol_nombre
       FROM usuarios u
       LEFT JOIN usuario_roles ur ON ur.usuario_id = u.id
       LEFT JOIN roles r ON r.id = ur.rol_id
       WHERE u.id = $1
       LIMIT 1`,
      [req.params.id]
    );

    const rolMsg = payload.rol_id === undefined ? "" : ` y rol a ${payload.rol_id}`;
    await recordAudit(
      authUser?.usuarioId,
      `USUARIOS_ACTUALIZAR: actualizó usuario ID ${req.params.id}${rolMsg}`
    );

    return res.json(usuarioResult.rows[0]);
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error al actualizar usuario",
      glosa: err.message || err.toString(),
    });
  }
}

router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM usuarios WHERE id=$1 RETURNING *",
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No encontrado" });
    }

    const authUser = getUserFromAuthHeader(req);
    await recordAudit(
      authUser?.usuarioId,
      `USUARIOS_ELIMINAR: eliminó usuario ID ${req.params.id}`
    );

    return res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error al eliminar usuario",
      glosa: err.message || err.toString(),
    });
  }
});

module.exports = router;

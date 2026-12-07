const express = require("express");
const { pool } = require("../db");
const {
  getUserFromAuthHeader,
  getUserRoles,
} = require("../utils/authHelper");

const router = express.Router();

router.post("/", async (req, res) => {
  const { accion, detalles } = req.body;
  try {
    const authUser = getUserFromAuthHeader(req);
    if (!authUser) {
      return res.status(401).json({
        error: "No autorizado",
        glosa: "Token inválido",
      });
    }
    const actionText = detalles ? `${accion}: ${detalles}` : accion;
    const result = await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2) RETURNING *",
      [authUser?.usuarioId || null, actionText]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error al registrar log",
      glosa: err.message || err.toString(),
    });
  }
});

router.get("/", async (req, res) => {
  try {
    const authUser = getUserFromAuthHeader(req);
    if (!authUser) {
      return res.status(401).json({
        error: "No autorizado",
        glosa: "Token inválido",
      });
    }

    if (authUser.empresaId) {
      const result = await pool.query(
        `SELECT a.*, u.nombre_usuario
         FROM auditoria a
         INNER JOIN usuarios u ON u.id = a.usuario_id
         INNER JOIN empresa_usuarios eu ON eu.usuario_id = u.id
         WHERE eu.empresa_id = $1
         ORDER BY a.id DESC`,
        [authUser.empresaId]
      );
      return res.json(result.rows);
    }

    const userRoles = await getUserRoles(authUser.usuarioId);
    if (!userRoles.includes("admin")) {
      return res.status(403).json({
        error: "No autorizado",
        glosa: "Solo los administradores pueden ver los registros de auditoría",
      });
    }

    const result = await pool.query(
      `SELECT a.*, u.nombre_usuario
       FROM auditoria a
       LEFT JOIN usuarios u ON u.id = a.usuario_id
       ORDER BY a.id DESC`
    );
    return res.json(result.rows);
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error al listar logs",
      glosa: err.message || err.toString(),
    });
  }
});

module.exports = router;

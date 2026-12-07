const express = require("express");
const { pool } = require("../db");
const {
  getUserFromAuthHeader,
  recordAudit,
  sendServerError,
} = require("../utils/authHelper");

const router = express.Router();

router.post("/", async (req, res) => {
  const { nombre } = req.body;
  try {
    const result = await pool.query(
      "INSERT INTO roles (nombre) VALUES ($1) RETURNING *",
      [nombre]
    );
    const authUser = getUserFromAuthHeader(req);
    await recordAudit(authUser?.usuarioId, `ROLES_CREAR: creó rol ${nombre}`);
    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return sendServerError(res, err, "Error al crear rol");
  }
});

router.get("/", async (_req, res) => {
  try {
    const result = await pool.query("SELECT * FROM roles ORDER BY id DESC");
    return res.json(result.rows);
  } catch (err) {
    return sendServerError(res, err, "Error al listar roles");
  }
});

router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM roles WHERE id=$1", [
      req.params.id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No encontrado" });
    }
    return res.json(result.rows[0]);
  } catch (err) {
    return sendServerError(res, err, "Error al obtener rol");
  }
});

router.put("/:id", async (req, res) => {
  const { nombre } = req.body;
  try {
    const result = await pool.query(
      "UPDATE roles SET nombre=$1 WHERE id=$2 RETURNING *",
      [nombre, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No encontrado" });
    }
    const authUser = getUserFromAuthHeader(req);
    await recordAudit(
      authUser?.usuarioId,
      `ROLES_ACTUALIZAR: actualizó rol ID ${req.params.id}`
    );
    return res.json(result.rows[0]);
  } catch (err) {
    return sendServerError(res, err, "Error al actualizar rol");
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM roles WHERE id=$1 RETURNING *",
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No encontrado" });
    }
    const authUser = getUserFromAuthHeader(req);
    await recordAudit(
      authUser?.usuarioId,
      `ROLES_ELIMINAR: eliminó rol ID ${req.params.id}`
    );
    return res.json({ deleted: true });
  } catch (err) {
    return sendServerError(res, err, "Error al eliminar rol");
  }
});

module.exports = router;

const express = require("express");
const jwt = require("jsonwebtoken");
const { pool } = require("../db");
const validate = require("../middleware/validate");
const { loginSchema, registerSchema } = require("../validations/auth");
const { normalizeRut } = require("../utils/rut");
const { getJwtSecret, recordAudit } = require("../utils/authHelper");

const router = express.Router();

async function checkRutAvailability(normalizedRut) {
  if (!normalizedRut) return { pacienteExistente: null, conflict: false };
  const rutCheck = await pool.query(
    "SELECT id, usuario_id FROM pacientes WHERE rut = $1",
    [normalizedRut]
  );
  if (rutCheck.rows.length === 0) {
    return { pacienteExistente: null, conflict: false };
  }
  const pacienteExistente = rutCheck.rows[0];
  return {
    pacienteExistente,
    conflict: Boolean(pacienteExistente.usuario_id),
  };
}

async function assignPacienteRole(userId) {
  const rolPacienteResult = await pool.query(
    "SELECT id FROM roles WHERE nombre = 'paciente'"
  );
  if (rolPacienteResult.rows.length > 0) {
    await pool.query(
      "INSERT INTO usuario_roles (usuario_id, rol_id) VALUES ($1, $2)",
      [userId, rolPacienteResult.rows[0].id]
    );
  }
}

async function syncPacienteRecord({ normalizedRut, pacienteExistente, userId, nombreUsuario, correo }) {
  if (!normalizedRut) return;
  if (pacienteExistente) {
    await pool.query("UPDATE pacientes SET usuario_id = $1 WHERE rut = $2", [
      userId,
      normalizedRut,
    ]);
    return;
  }
  await pool.query(
    `INSERT INTO pacientes (rut, primer_nombre, apellido_paterno, email, fecha_nacimiento, sexo, usuario_id)
     VALUES ($1, $2, $3, $4, '2000-01-01', 'M', $5)`,
    [normalizedRut, nombreUsuario, "", correo, userId]
  );
}

router.post("/login", validate(loginSchema), async (req, res) => {
  const { nombre_usuario, password } = req.body;
  try {
    const result = await pool.query(
      "SELECT id, nombre_usuario, contrasena, correo FROM usuarios WHERE nombre_usuario = $1",
      [nombre_usuario]
    );
    if (result.rows.length === 0 || result.rows[0].contrasena !== password) {
      return res.status(401).json({ error: "Credenciales inválidas" });
    }
    const user = result.rows[0];

    const rolesResult = await pool.query(
      `SELECT r.id, r.nombre
       FROM usuario_roles ur
       JOIN roles r ON r.id = ur.rol_id
       WHERE ur.usuario_id = $1`,
      [user.id]
    );
    const roles = rolesResult.rows.map((r) => ({ id: r.id, nombre: r.nombre }));
    const rolNombre = roles[0]?.nombre || null;
    const rolId = roles[0]?.id || null;

    const pacienteResult = await pool.query(
      "SELECT id FROM pacientes WHERE usuario_id = $1",
      [user.id]
    );
    const pacienteId = pacienteResult.rows[0]?.id || null;

    const token = jwt.sign(
      {
        usuarioId: user.id,
        nombreUsuario: user.nombre_usuario,
        rolId,
        rolNombre,
        pacienteId,
        roles,
      },
      getJwtSecret(),
      { expiresIn: "2h" }
    );

    await recordAudit(user.id, "LOGIN: usuario inició sesión");
    return res.json({ token });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ error: "Error en login", glosa: err.message || err.toString() });
  }
});

router.post("/registro", validate(registerSchema), async (req, res) => {
  const { nombre_usuario, password, correo, rut } = req.body;
  try {
    const normalizedRut = rut ? normalizeRut(rut) : null;
    const { pacienteExistente, conflict } = await checkRutAvailability(normalizedRut);

    if (conflict) {
      return res.status(400).json({
        error: "RUT ya registrado",
        glosa: "Este RUT ya tiene una cuenta de usuario asociada",
      });
    }

    const usuarioCheck = await pool.query(
      "SELECT id FROM usuarios WHERE nombre_usuario = $1 OR correo = $2",
      [nombre_usuario, correo]
    );
    if (usuarioCheck.rows.length > 0) {
      return res.status(400).json({
        error: "Usuario o correo duplicado",
        glosa: "El nombre de usuario o correo electrónico ya está en uso",
      });
    }

    const userResult = await pool.query(
      "INSERT INTO usuarios (nombre_usuario, contrasena, correo) VALUES ($1, $2, $3) RETURNING id, nombre_usuario, correo, created_at",
      [nombre_usuario, password, correo]
    );
    const user = userResult.rows[0];

    await assignPacienteRole(user.id);
    await syncPacienteRecord({
      normalizedRut,
      pacienteExistente,
      userId: user.id,
      nombreUsuario: nombre_usuario,
      correo,
    });
    await recordAudit(user.id, "REGISTRO: nuevo usuario registrado");

    return res.status(201).json({
      message: "Usuario registrado exitosamente",
      usuario: user,
    });
  } catch (err) {
    console.error(err);
    if (err.code === "23505") {
      return res.status(400).json({
        error: "Error al registrar",
        glosa: "El nombre de usuario o correo ya existe",
      });
    }
    return res.status(500).json({
      error: "Error al registrar",
      glosa: err.message || err.toString(),
    });
  }
});

module.exports = router;

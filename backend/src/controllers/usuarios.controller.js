const db = require('../config/db');
const { validatePasswordPolicy, hashPassword } = require('../utils/password');
const { validateRut, formatRut } = require('../utils/rut');
const { logAudit } = require('../utils/audit');

// GET /api/usuarios (RF-2.6) - Solo Administrador
const listUsers = async (req, res, next) => {
  try {
    const { q = '', rol = '', incluir_inactivos = 'false' } = req.query;
    const params = [];
    const conditions = [];

    if (incluir_inactivos !== 'true') {
      conditions.push('u.activo = TRUE');
    }

    if (q.trim()) {
      params.push(`%${q.trim().toLowerCase()}%`);
      const idx = params.length;
      conditions.push(
        `(LOWER(u.nombre_usuario) LIKE $${idx} OR LOWER(u.nombre_completo) LIKE $${idx} OR LOWER(u.correo) LIKE $${idx} OR LOWER(COALESCE(u.rut, '')) LIKE $${idx})`
      );
    }

    if (rol.trim()) {
      params.push(rol.trim().toLowerCase());
      conditions.push(`r.nombre = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.query(
      `SELECT u.id, u.nombre_usuario, u.correo, u.nombre_completo, u.rut,
              u.activo, u.ultimo_acceso, u.creado_en, u.eliminado_en,
              r.id AS rol_id, r.nombre AS rol,
              COALESCE(
                json_agg(DISTINCT jsonb_build_object('id', e.id, 'nombre', e.nombre))
                FILTER (WHERE e.id IS NOT NULL),
                '[]'
              ) AS empresas
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       LEFT JOIN usuario_empresas ue ON ue.usuario_id = u.id
       LEFT JOIN empresas e ON e.id = ue.empresa_id AND e.activo = TRUE
       ${whereClause}
       GROUP BY u.id, r.id
       ORDER BY u.creado_en DESC`,
      params
    );

    return res.json({ data: result.rows, total: result.rowCount });
  } catch (err) {
    return next(err);
  }
};

// GET /api/usuarios/:id
const getUserById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `SELECT u.id, u.nombre_usuario, u.correo, u.nombre_completo, u.rut,
              u.activo, u.ultimo_acceso, u.creado_en,
              r.id AS rol_id, r.nombre AS rol,
              COALESCE(
                json_agg(DISTINCT jsonb_build_object('id', e.id, 'nombre', e.nombre))
                FILTER (WHERE e.id IS NOT NULL),
                '[]'
              ) AS empresas
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       LEFT JOIN usuario_empresas ue ON ue.usuario_id = u.id
       LEFT JOIN empresas e ON e.id = ue.empresa_id AND e.activo = TRUE
       WHERE u.id = $1
       GROUP BY u.id, r.id`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Usuario no encontrado',
        message: 'No existe un usuario con el identificador indicado.',
      });
    }

    return res.json({ data: result.rows[0] });
  } catch (err) {
    return next(err);
  }
};

// POST /api/usuarios - Admin crea usuario directamente
const createUser = async (req, res, next) => {
  const client = await db.getClient();
  try {
    const {
      nombre_usuario,
      correo,
      contrasena,
      nombre_completo,
      rut,
      rol = 'paciente',
      empresa_ids = [1],
    } = req.body;

    const policy = validatePasswordPolicy(contrasena);
    if (!policy.valid) {
      return res.status(400).json({
        error: 'Contraseña insegura',
        message: 'La contraseña no cumple con la política de seguridad.',
        details: policy.errors.map((m) => ({ field: 'contrasena', message: m })),
      });
    }

    let formattedRut = null;
    if (rut && String(rut).trim() !== '') {
      if (!validateRut(rut)) {
        return res.status(400).json({
          error: 'RUT inválido',
          message: 'El RUT ingresado no es válido.',
        });
      }
      formattedRut = formatRut(rut);
    }

    await client.query('BEGIN');

    const roleRes = await client.query('SELECT id, nombre FROM roles WHERE nombre = $1', [
      rol,
    ]);
    if (roleRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Rol inválido',
        message: 'El rol especificado no existe (administrador, medico, paciente).',
      });
    }

    const passwordHash = await hashPassword(contrasena);
    const inserted = await client.query(
      `INSERT INTO usuarios (nombre_usuario, correo, password_hash, nombre_completo, rut, rol_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, nombre_usuario, correo, nombre_completo, rut, activo, creado_en`,
      [
        nombre_usuario.trim(),
        correo.trim().toLowerCase(),
        passwordHash,
        nombre_completo.trim(),
        formattedRut,
        roleRes.rows[0].id,
      ]
    );

    const userId = inserted.rows[0].id;
    const validEmpresaIds = Array.isArray(empresa_ids) && empresa_ids.length > 0 ? empresa_ids : [1];
    for (const empId of validEmpresaIds) {
      await client.query(
        'INSERT INTO usuario_empresas (usuario_id, empresa_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [userId, empId]
      );
    }

    await client.query('COMMIT');

    await logAudit({
      req,
      accion: 'CREAR_USUARIO',
      entidad: 'usuarios',
      entidadId: userId,
      nivel: 'INFO',
      detalle: { nombre_usuario, rol },
    });

    return res.status(201).json({
      message: 'Usuario creado exitosamente.',
      data: { ...inserted.rows[0], rol: roleRes.rows[0].nombre },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

// PUT /api/usuarios/:id (RF-2.7) - Editar usuario y establecer roles
const updateUser = async (req, res, next) => {
  const client = await db.getClient();
  try {
    const { id } = req.params;
    const { nombre_completo, correo, rut, rol, activo, contrasena, empresa_ids } = req.body;

    await client.query('BEGIN');

    const existing = await client.query(
      `SELECT u.*, r.nombre AS rol_actual
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       WHERE u.id = $1`,
      [id]
    );
    if (existing.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Usuario no encontrado',
        message: 'No se encontró el usuario solicitado.',
      });
    }

    let roleId = existing.rows[0].rol_id;
    let roleName = existing.rows[0].rol_actual;
    if (rol) {
      const roleRes = await client.query('SELECT id, nombre FROM roles WHERE nombre = $1', [
        rol,
      ]);
      if (roleRes.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: 'Rol inválido',
          message: 'El rol especificado no es válido.',
        });
      }
      roleId = roleRes.rows[0].id;
      roleName = roleRes.rows[0].nombre;
    }

    let formattedRut = existing.rows[0].rut;
    if (rut !== undefined) {
      if (rut === null || String(rut).trim() === '') {
        formattedRut = null;
      } else {
        if (!validateRut(rut)) {
          await client.query('ROLLBACK');
          return res.status(400).json({
            error: 'RUT inválido',
            message: 'El RUT ingresado no es válido.',
          });
        }
        formattedRut = formatRut(rut);
      }
    }

    let passwordHash = existing.rows[0].password_hash;
    if (contrasena && contrasena.trim() !== '') {
      const policy = validatePasswordPolicy(contrasena);
      if (!policy.valid) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: 'Contraseña insegura',
          message: 'La nueva contraseña no cumple con la política de seguridad.',
          details: policy.errors.map((m) => ({ field: 'contrasena', message: m })),
        });
      }
      passwordHash = await hashPassword(contrasena);
    }

    const nextActive = typeof activo === 'boolean' ? activo : existing.rows[0].activo;
    const updated = await client.query(
      `UPDATE usuarios
       SET nombre_completo = $1,
           correo = $2,
           rut = $3,
           rol_id = $4,
           password_hash = $5,
           activo = $6,
           eliminado_en = CASE WHEN $6 = TRUE THEN NULL ELSE COALESCE(eliminado_en, NOW()) END,
           actualizado_en = NOW()
       WHERE id = $7
       RETURNING id, nombre_usuario, correo, nombre_completo, rut, activo`,
      [
        nombre_completo?.trim() || existing.rows[0].nombre_completo,
        correo?.trim().toLowerCase() || existing.rows[0].correo,
        formattedRut,
        roleId,
        passwordHash,
        nextActive,
        id,
      ]
    );

    if (Array.isArray(empresa_ids) && empresa_ids.length > 0) {
      await client.query('DELETE FROM usuario_empresas WHERE usuario_id = $1', [id]);
      for (const empId of empresa_ids) {
        await client.query(
          'INSERT INTO usuario_empresas (usuario_id, empresa_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [id, empId]
        );
      }
    }

    await client.query('COMMIT');

    await logAudit({
      req,
      accion: 'EDITAR_USUARIO',
      entidad: 'usuarios',
      entidadId: id,
      nivel: roleName !== existing.rows[0].rol_actual ? 'WARN' : 'INFO',
      detalle: {
        rol_anterior: existing.rows[0].rol_actual,
        rol_nuevo: roleName,
        activo: nextActive,
      },
    });

    return res.json({
      message: 'Usuario actualizado correctamente.',
      data: { ...updated.rows[0], rol: roleName },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

// DELETE /api/usuarios/:id (RF-2.8) - Eliminación lógica
const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (id === req.user.id) {
      return res.status(400).json({
        error: 'Operación no permitida',
        message: 'No puede eliminar su propia cuenta de administrador activa.',
      });
    }

    const result = await db.query(
      `UPDATE usuarios
       SET activo = FALSE, eliminado_en = NOW(), actualizado_en = NOW()
       WHERE id = $1 AND activo = TRUE
       RETURNING id, nombre_usuario`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Usuario no encontrado',
        message: 'El usuario no existe o ya fue eliminado.',
      });
    }

    // Revocar refresh tokens activos del usuario eliminado
    await db.query(
      'UPDATE refresh_tokens SET revocado = TRUE, revocado_en = NOW() WHERE usuario_id = $1 AND revocado = FALSE',
      [id]
    );

    await logAudit({
      req,
      accion: 'ELIMINAR_USUARIO',
      entidad: 'usuarios',
      entidadId: id,
      nivel: 'WARN',
      detalle: {
        nombre_usuario: result.rows[0].nombre_usuario,
        tipo_eliminacion: 'logica',
      },
    });

    return res.json({
      message: 'Usuario eliminado lógicamente de la plataforma.',
      data: result.rows[0],
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};

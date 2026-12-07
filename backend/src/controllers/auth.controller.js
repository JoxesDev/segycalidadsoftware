const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const db = require('../config/db');
const {
  validatePasswordPolicy,
  hashPassword,
  verifyPassword,
} = require('../utils/password');
const { validateRut, formatRut } = require('../utils/rut');
const { sha256 } = require('../utils/crypto');
const { logAudit, extractClientIp } = require('../utils/audit');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const buildTokenPair = async (user, req) => {
  const jti = crypto.randomUUID();
  const accessToken = jwt.sign(
    {
      sub: user.id,
      username: user.nombre_usuario,
      rol: user.rol,
      jti,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );

  const refreshJti = crypto.randomUUID();
  const refreshToken = jwt.sign(
    {
      sub: user.id,
      type: 'refresh',
      jti: refreshJti,
    },
    config.jwtRefreshSecret,
    { expiresIn: config.jwtRefreshExpiresIn }
  );

  const decodedRefresh = jwt.decode(refreshToken);
  const expiresAt = new Date(decodedRefresh.exp * 1000);

  await db.query(
    `INSERT INTO refresh_tokens (usuario_id, token_hash, expira_en, ip_origen, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      user.id,
      sha256(refreshToken),
      expiresAt,
      extractClientIp(req),
      req?.headers?.['user-agent']?.slice(0, 250) || null,
    ]
  );

  return { accessToken, refreshToken, expiresAt };
};

const setRefreshCookie = (res, refreshToken) => {
  res.cookie('cuidarte_refresh_token', refreshToken, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const getUserPayload = async (userId) => {
  const userRes = await db.query(
    `SELECT u.id, u.nombre_usuario, u.correo, u.nombre_completo, u.rut,
            u.activo, u.ultimo_acceso, r.nombre AS rol
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.id = $1`,
    [userId]
  );
  if (userRes.rowCount === 0) return null;

  const empresasRes = await db.query(
    `SELECT e.id, e.nombre, e.rut_empresa
     FROM usuario_empresas ue
     JOIN empresas e ON e.id = ue.empresa_id
     WHERE ue.usuario_id = $1 AND e.activo = TRUE`,
    [userId]
  );

  const pacienteRes = await db.query(
    'SELECT id, rut, nombres, apellidos FROM pacientes WHERE usuario_id = $1 AND activo = TRUE',
    [userId]
  );

  return {
    ...userRes.rows[0],
    empresas: empresasRes.rows,
    paciente: pacienteRes.rows[0] || null,
  };
};

// POST /api/auth/login (RF-1.1)
const login = async (req, res, next) => {
  try {
    const { nombre_usuario, contrasena } = req.body;

    const userRes = await db.query(
      `SELECT u.*, r.nombre AS rol
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       WHERE LOWER(u.nombre_usuario) = LOWER($1)`,
      [nombre_usuario]
    );

    if (userRes.rowCount === 0) {
      await logAudit({
        req,
        nombreUsuario: nombre_usuario,
        rol: 'anonimo',
        accion: 'LOGIN_FALLIDO',
        entidad: 'auth',
        nivel: 'WARN',
        detalle: { motivo: 'Usuario no encontrado' },
      });
      return res.status(401).json({
        error: 'Credenciales inválidas',
        message: 'El nombre de usuario o la contraseña son incorrectos.',
      });
    }

    const user = userRes.rows[0];

    if (!user.activo) {
      await logAudit({
        req,
        usuarioId: user.id,
        nombreUsuario: user.nombre_usuario,
        rol: user.rol,
        accion: 'LOGIN_BLOQUEADO',
        entidad: 'auth',
        nivel: 'WARN',
        detalle: { motivo: 'Cuenta inactiva' },
      });
      return res.status(403).json({
        error: 'Cuenta inactiva',
        message: 'Su cuenta se encuentra desactivada. Contacte a un administrador.',
      });
    }

    if (user.bloqueado_hasta && new Date(user.bloqueado_hasta) > new Date()) {
      await logAudit({
        req,
        usuarioId: user.id,
        nombreUsuario: user.nombre_usuario,
        rol: user.rol,
        accion: 'LOGIN_CUENTA_BLOQUEADA',
        entidad: 'auth',
        nivel: 'ALERT',
        detalle: { bloqueado_hasta: user.bloqueado_hasta },
      });
      return res.status(423).json({
        error: 'Cuenta temporalmente bloqueada',
        message:
          'Demasiados intentos fallidos. Intente nuevamente en unos minutos por su seguridad.',
      });
    }

    const passwordValid = await verifyPassword(contrasena, user.password_hash);
    if (!passwordValid) {
      const nextAttempts = (user.intentos_fallidos || 0) + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      const lockUntil = shouldLock
        ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
        : null;

      await db.query(
        `UPDATE usuarios
         SET intentos_fallidos = $1, bloqueado_hasta = $2, actualizado_en = NOW()
         WHERE id = $3`,
        [nextAttempts, lockUntil, user.id]
      );

      await logAudit({
        req,
        usuarioId: user.id,
        nombreUsuario: user.nombre_usuario,
        rol: user.rol,
        accion: shouldLock ? 'CUENTA_BLOQUEADA_INTENTOS' : 'LOGIN_FALLIDO',
        entidad: 'auth',
        entidadId: user.id,
        nivel: shouldLock ? 'ALERT' : 'WARN',
        detalle: { intentos_fallidos: nextAttempts },
      });

      return res.status(401).json({
        error: 'Credenciales inválidas',
        message: shouldLock
          ? 'Ha superado el límite de intentos. Su cuenta fue bloqueada por 15 minutos.'
          : 'El nombre de usuario o la contraseña son incorrectos.',
      });
    }

    await db.query(
      `UPDATE usuarios
       SET intentos_fallidos = 0, bloqueado_hasta = NULL, ultimo_acceso = NOW(), actualizado_en = NOW()
       WHERE id = $1`,
      [user.id]
    );

    const { accessToken, refreshToken } = await buildTokenPair(user, req);
    setRefreshCookie(res, refreshToken);

    const userPayload = await getUserPayload(user.id);

    await logAudit({
      req,
      usuarioId: user.id,
      nombreUsuario: user.nombre_usuario,
      rol: user.rol,
      accion: 'LOGIN_EXITOSO',
      entidad: 'auth',
      entidadId: user.id,
      nivel: 'INFO',
    });

    return res.json({
      message: 'Inicio de sesión exitoso.',
      accessToken,
      refreshToken,
      user: userPayload,
    });
  } catch (err) {
    return next(err);
  }
};

const linkOrCreatePatientProfile = async (
  client,
  { userId, empresaId, formattedRut, displayName, correo }
) => {
  if (!formattedRut) return;
  const existingPatient = await client.query(
    'SELECT id FROM pacientes WHERE rut = $1 AND usuario_id IS NULL AND activo = TRUE',
    [formattedRut]
  );
  if (existingPatient.rowCount > 0) {
    await client.query(
      'UPDATE pacientes SET usuario_id = $1, actualizado_en = NOW() WHERE id = $2',
      [userId, existingPatient.rows[0].id]
    );
    return;
  }
  if (!empresaId) return;

  const nameParts = displayName.split(' ');
  const nombres = nameParts[0] || displayName;
  const apellidos = nameParts.slice(1).join(' ') || 'Sin especificar';
  await client.query(
    `INSERT INTO pacientes (usuario_id, empresa_id, rut, nombres, apellidos, fecha_nacimiento, correo, creado_por)
     VALUES ($1, $2, $3, $4, $5, '1980-01-01', $6, $1)`,
    [userId, empresaId, formattedRut, nombres, apellidos, correo.trim().toLowerCase()]
  );
};

// POST /api/auth/register (RF-2.1)
const register = async (req, res, next) => {
  const client = await db.getClient();
  try {
    const {
      nombre_usuario,
      correo,
      contrasena,
      nombre_completo,
      rut,
      consentimiento_datos = true,
    } = req.body;

    if (!consentimiento_datos) {
      return res.status(400).json({
        error: 'Consentimiento requerido',
        message:
          'Debe aceptar la política de protección de datos personales (Ley 19.628 / 21.719) para registrarse.',
      });
    }

    const policy = validatePasswordPolicy(contrasena);
    if (!policy.valid) {
      return res.status(400).json({
        error: 'Contraseña insegura',
        message: 'La contraseña no cumple con la política de seguridad.',
        details: policy.errors.map((msg) => ({ field: 'contrasena', message: msg })),
      });
    }

    let formattedRut = null;
    if (rut && String(rut).trim() !== '') {
      if (!validateRut(rut)) {
        return res.status(400).json({
          error: 'RUT inválido',
          message: 'El RUT ingresado no es válido. Ejemplo: 12.345.678-9.',
        });
      }
      formattedRut = formatRut(rut);
    }

    await client.query('BEGIN');

    const dup = await client.query(
      `SELECT id FROM usuarios
       WHERE LOWER(nombre_usuario) = LOWER($1) OR LOWER(correo) = LOWER($2)
       OR ($3::text IS NOT NULL AND rut = $3)`,
      [nombre_usuario, correo, formattedRut]
    );
    if (dup.rowCount > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: 'Usuario existente',
        message: 'El nombre de usuario, correo o RUT ya se encuentra registrado.',
      });
    }

    const roleRes = await client.query(
      "SELECT id, nombre FROM roles WHERE nombre = 'paciente'"
    );
    const pacienteRole = roleRes.rows[0];
    const empresaRes = await client.query(
      'SELECT id FROM empresas WHERE activo = TRUE ORDER BY id ASC LIMIT 1'
    );
    const defaultEmpresaId = empresaRes.rows[0]?.id;

    const passwordHash = await hashPassword(contrasena);
    const displayName = nombre_completo?.trim() || nombre_usuario;

    const insertUser = await client.query(
      `INSERT INTO usuarios
        (nombre_usuario, correo, password_hash, nombre_completo, rut, rol_id, consentimiento_datos, consentimiento_fecha)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, NOW())
       RETURNING id, nombre_usuario, correo, nombre_completo, rut`,
      [
        nombre_usuario.trim(),
        correo.trim().toLowerCase(),
        passwordHash,
        displayName,
        formattedRut,
        pacienteRole.id,
      ]
    );

    const newUser = { ...insertUser.rows[0], rol: 'paciente' };

    if (defaultEmpresaId) {
      await client.query(
        'INSERT INTO usuario_empresas (usuario_id, empresa_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [newUser.id, defaultEmpresaId]
      );
    }

    await linkOrCreatePatientProfile(client, {
      userId: newUser.id,
      empresaId: defaultEmpresaId,
      formattedRut,
      displayName,
      correo,
    });

    await client.query('COMMIT');

    const { accessToken, refreshToken } = await buildTokenPair(newUser, req);
    setRefreshCookie(res, refreshToken);

    const userPayload = await getUserPayload(newUser.id);

    await logAudit({
      req,
      usuarioId: newUser.id,
      nombreUsuario: newUser.nombre_usuario,
      rol: 'paciente',
      accion: 'REGISTRO_USUARIO',
      entidad: 'usuarios',
      entidadId: newUser.id,
      nivel: 'INFO',
      detalle: { rol: 'paciente' },
    });

    return res.status(201).json({
      message: 'Registro completado exitosamente. Bienvenido a Cuidarte+.',
      accessToken,
      refreshToken,
      user: userPayload,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

// POST /api/auth/refresh (RF-1.2, NFR-SEG-9)
const refresh = async (req, res, next) => {
  try {
    const incomingToken =
      req.body?.refreshToken || req.cookies?.cuidarte_refresh_token;

    if (!incomingToken) {
      return res.status(401).json({
        error: 'Token requerido',
        message: 'No se encontró un refresh token válido.',
      });
    }

    let payload;
    try {
      payload = jwt.verify(incomingToken, config.jwtRefreshSecret);
    } catch (_err) {
      return res.status(401).json({
        error: 'Refresh token inválido',
        message: 'Su sesión ha expirado. Inicie sesión nuevamente.',
      });
    }

    const tokenHash = sha256(incomingToken);
    const stored = await db.query(
      `SELECT rt.*, u.nombre_usuario, u.activo, r.nombre AS rol
       FROM refresh_tokens rt
       JOIN usuarios u ON u.id = rt.usuario_id
       JOIN roles r ON r.id = u.rol_id
       WHERE rt.token_hash = $1`,
      [tokenHash]
    );

    if (
      stored.rowCount === 0 ||
      stored.rows[0].revocado ||
      new Date(stored.rows[0].expira_en) < new Date() ||
      !stored.rows[0].activo
    ) {
      // Posible reutilización de token revocado -> alerta de seguridad
      if (stored.rowCount > 0 && stored.rows[0].revocado) {
        await logAudit({
          req,
          usuarioId: stored.rows[0].usuario_id,
          nombreUsuario: stored.rows[0].nombre_usuario,
          rol: stored.rows[0].rol,
          accion: 'REUTILIZACION_REFRESH_TOKEN',
          entidad: 'auth',
          nivel: 'ALERT',
          detalle: { motivo: 'Intento de usar un refresh token ya revocado' },
        });
      }
      return res.status(401).json({
        error: 'Sesión revocada o expirada',
        message: 'Por seguridad, inicie sesión nuevamente.',
      });
    }

    // Rotación: revocar el refresh token anterior y emitir un nuevo par
    await db.query(
      'UPDATE refresh_tokens SET revocado = TRUE, revocado_en = NOW() WHERE id = $1',
      [stored.rows[0].id]
    );

    const user = {
      id: payload.sub,
      nombre_usuario: stored.rows[0].nombre_usuario,
      rol: stored.rows[0].rol,
    };

    const { accessToken, refreshToken } = await buildTokenPair(user, req);
    setRefreshCookie(res, refreshToken);

    return res.json({
      accessToken,
      refreshToken,
    });
  } catch (err) {
    return next(err);
  }
};

// POST /api/auth/logout (RF-1.2)
const logout = async (req, res, next) => {
  try {
    // 1. Revocar el access token actual vía JTI blacklist
    if (req.user?.jti && req.user?.tokenExp) {
      await db.query(
        `INSERT INTO revoked_tokens (jti, expira_en)
         VALUES ($1, $2) ON CONFLICT (jti) DO NOTHING`,
        [req.user.jti, new Date(req.user.tokenExp * 1000)]
      );
    }

    // 2. Revocar refresh token recibido o todos los del usuario si se indica
    const incomingRefresh =
      req.body?.refreshToken || req.cookies?.cuidarte_refresh_token;
    if (incomingRefresh) {
      await db.query(
        'UPDATE refresh_tokens SET revocado = TRUE, revocado_en = NOW() WHERE token_hash = $1',
        [sha256(incomingRefresh)]
      );
    } else if (req.user?.id) {
      await db.query(
        'UPDATE refresh_tokens SET revocado = TRUE, revocado_en = NOW() WHERE usuario_id = $1 AND revocado = FALSE',
        [req.user.id]
      );
    }

    res.clearCookie('cuidarte_refresh_token', { path: '/api/auth' });

    await logAudit({
      req,
      accion: 'LOGOUT',
      entidad: 'auth',
      entidadId: req.user?.id,
      nivel: 'INFO',
    });

    return res.json({ message: 'Sesión cerrada y tokens revocados correctamente.' });
  } catch (err) {
    return next(err);
  }
};

// GET /api/auth/me
const me = async (req, res, next) => {
  try {
    const userPayload = await getUserPayload(req.user.id);
    if (!userPayload) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    return res.json({ user: userPayload });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  login,
  register,
  refresh,
  logout,
  me,
};

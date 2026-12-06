const jwt = require('jsonwebtoken');
const config = require('../config/env');
const db = require('../config/db');
const { logAudit } = require('../utils/audit');

/**
 * Verifica el JWT Bearer en Authorization, comprueba revocación (RF-1.2)
 * y adjunta el usuario autenticado en req.user.
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'No autenticado',
        message: 'Se requiere un token de acceso válido para continuar.',
      });
    }

    const token = authHeader.slice(7).trim();
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch (err) {
      return res.status(401).json({
        error: 'Token inválido o expirado',
        message: 'Su sesión ha expirado o el token no es válido. Inicie sesión nuevamente.',
      });
    }

    // Verificar si el JTI fue revocado por logout (RF-1.2)
    if (payload.jti) {
      const revoked = await db.query(
        'SELECT 1 FROM revoked_tokens WHERE jti = $1',
        [payload.jti]
      );
      if (revoked.rowCount > 0) {
        return res.status(401).json({
          error: 'Sesión revocada',
          message: 'Esta sesión fue cerrada. Por favor inicie sesión nuevamente.',
        });
      }
    }

    // Confirmar que el usuario sigue activo en BD
    const userRes = await db.query(
      `SELECT u.id, u.nombre_usuario, u.correo, u.nombre_completo, u.rut, u.activo,
              r.nombre AS rol
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       WHERE u.id = $1`,
      [payload.sub]
    );

    if (userRes.rowCount === 0 || !userRes.rows[0].activo) {
      return res.status(401).json({
        error: 'Usuario inactivo',
        message: 'La cuenta no se encuentra activa en la plataforma.',
      });
    }

    const empresasRes = await db.query(
      `SELECT e.id, e.nombre
       FROM usuario_empresas ue
       JOIN empresas e ON e.id = ue.empresa_id
       WHERE ue.usuario_id = $1 AND e.activo = TRUE`,
      [payload.sub]
    );

    req.user = {
      ...userRes.rows[0],
      jti: payload.jti,
      tokenExp: payload.exp,
      empresas: empresasRes.rows,
    };

    return next();
  } catch (err) {
    return next(err);
  }
};

/**
 * Control de acceso basado en roles en backend (NFR-SEG-4 / RB-1, RB-2, RB-3).
 */
const authorizeRoles = (...allowedRoles) => async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: 'No autenticado',
      message: 'Debe iniciar sesión para acceder a este recurso.',
    });
  }

  if (!allowedRoles.includes(req.user.rol)) {
    await logAudit({
      req,
      accion: 'ACCESO_DENEGADO',
      entidad: 'seguridad',
      nivel: 'ALERT',
      detalle: {
        ruta: req.originalUrl,
        metodo: req.method,
        rolActual: req.user.rol,
        rolesPermitidos: allowedRoles,
      },
    });

    return res.status(403).json({
      error: 'Acceso denegado',
      message: 'No tiene permisos suficientes para realizar esta operación.',
    });
  }

  return next();
};

module.exports = {
  authenticate,
  authorizeRoles,
};

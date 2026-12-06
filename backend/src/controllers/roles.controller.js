const db = require('../config/db');

const listRoles = async (_req, res, next) => {
  try {
    const result = await db.query(
      'SELECT id, nombre, descripcion FROM roles ORDER BY id ASC'
    );
    return res.json({ data: result.rows });
  } catch (err) {
    return next(err);
  }
};

const listEmpresas = async (_req, res, next) => {
  try {
    const result = await db.query(
      'SELECT id, nombre, rut_empresa, direccion FROM empresas WHERE activo = TRUE ORDER BY id ASC'
    );
    return res.json({ data: result.rows });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listRoles,
  listEmpresas,
};

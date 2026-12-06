const express = require('express');
const rolesController = require('../controllers/roles.controller');
const { authenticate, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.get(
  '/',
  authenticate,
  authorizeRoles('administrador', 'medico'),
  rolesController.listRoles
);

router.get('/empresas', authenticate, rolesController.listEmpresas);

module.exports = router;

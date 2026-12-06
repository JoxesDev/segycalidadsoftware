const express = require('express');
const auditoriaController = require('../controllers/auditoria.controller');
const { authenticate, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

// RF-5.1: Solo Administrador revisa auditoría y alertas de seguridad
router.get(
  '/',
  authenticate,
  authorizeRoles('administrador'),
  auditoriaController.listAuditLogs
);

module.exports = router;

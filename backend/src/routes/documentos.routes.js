const express = require('express');
const { param } = require('express-validator');
const documentosController = require('../controllers/documentos.controller');
const { authenticate, authorizeRoles } = require('../middlewares/auth');
const { handleValidationErrors } = require('../middlewares/validate');
const { upload } = require('../middlewares/upload');

const router = express.Router();

router.use(authenticate);

// Listar documentos accesibles según rol
router.get('/', documentosController.listDocuments);

// Subir múltiples documentos a un examen existente (RF-3.2, RF-4.3, RF-4.4)
router.post(
  '/examen/:examenId',
  authorizeRoles('administrador', 'medico'),
  [param('examenId').isUUID().withMessage('ID de examen inválido.')],
  handleValidationErrors,
  upload.array('documentos', 5),
  documentosController.uploadDocuments
);

// Visualizar o descargar documento descifrado (RF-4.2)
router.get(
  '/:id/descargar',
  [param('id').isUUID().withMessage('ID de documento inválido.')],
  handleValidationErrors,
  documentosController.downloadDocument
);

// Eliminación lógica de documento (RF-3.3)
router.delete(
  '/:id',
  authorizeRoles('administrador', 'medico'),
  [param('id').isUUID().withMessage('ID de documento inválido.')],
  handleValidationErrors,
  documentosController.deleteDocument
);

module.exports = router;

const express = require('express');
const { body, param } = require('express-validator');
const examenesController = require('../controllers/examenes.controller');
const { authenticate, authorizeRoles } = require('../middlewares/auth');
const { handleValidationErrors } = require('../middlewares/validate');
const { upload } = require('../middlewares/upload');

const router = express.Router();

router.use(authenticate);

// RF-3 / RF-4.1: Listar exámenes (Paciente ve solo los propios; Médico/Admin todos o filtrados)
router.get('/', examenesController.listExams);

router.get(
  '/:id',
  [param('id').isUUID().withMessage('ID de examen inválido.')],
  handleValidationErrors,
  examenesController.getExamById
);

// RF-3.1: Crear examen médico con carga opcional de múltiples archivos (Médico y Administrador)
router.post(
  '/',
  authorizeRoles('administrador', 'medico'),
  upload.array('documentos', 5),
  [
    body('paciente_id').isUUID().withMessage('Debe indicar un paciente válido.'),
    body('tipo_examen')
      .trim()
      .isLength({ min: 2, max: 150 })
      .withMessage('El tipo de examen es obligatorio.'),
    body('fecha_examen')
      .isISO8601()
      .withMessage('La fecha del examen debe tener formato YYYY-MM-DD.'),
    body('estado')
      .optional()
      .isIn(['pendiente', 'en_proceso', 'disponible', 'revisado']),
  ],
  handleValidationErrors,
  examenesController.createExam
);

// RF-3.2: Editar examen médico y/o adjuntar nuevos documentos (Médico y Administrador)
router.put(
  '/:id',
  authorizeRoles('administrador', 'medico'),
  upload.array('documentos', 5),
  [
    param('id').isUUID().withMessage('ID de examen inválido.'),
    body('tipo_examen').optional().trim().isLength({ min: 2, max: 150 }),
    body('fecha_examen').optional().isISO8601(),
    body('estado')
      .optional()
      .isIn(['pendiente', 'en_proceso', 'disponible', 'revisado']),
  ],
  handleValidationErrors,
  examenesController.updateExam
);

// RF-3.3: Eliminación lógica de examen médico (Médico y Administrador)
router.delete(
  '/:id',
  authorizeRoles('administrador', 'medico'),
  [param('id').isUUID().withMessage('ID de examen inválido.')],
  handleValidationErrors,
  examenesController.deleteExam
);

module.exports = router;

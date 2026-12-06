const express = require('express');
const { body, param } = require('express-validator');
const pacientesController = require('../controllers/pacientes.controller');
const { authenticate, authorizeRoles } = require('../middlewares/auth');
const { handleValidationErrors } = require('../middlewares/validate');

const router = express.Router();

router.use(authenticate);

// RF-2.2: Buscar y listar pacientes (Médico y Administrador)
router.get(
  '/',
  authorizeRoles('administrador', 'medico'),
  pacientesController.listPatients
);

// RF-2.5: Visualizar paciente (Médico, Administrador o el propio Paciente)
router.get(
  '/:id',
  [param('id').isUUID().withMessage('ID de paciente inválido.')],
  handleValidationErrors,
  pacientesController.getPatientById
);

// RF-2.3: Registrar paciente (Médico y Administrador)
router.post(
  '/',
  authorizeRoles('administrador', 'medico'),
  [
    body('rut').trim().notEmpty().withMessage('El RUT es obligatorio.'),
    body('nombres')
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Los nombres son obligatorios.'),
    body('apellidos')
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Los apellidos son obligatorios.'),
    body('fecha_nacimiento')
      .isISO8601()
      .withMessage('La fecha de nacimiento debe tener formato YYYY-MM-DD.'),
    body('correo')
      .optional({ values: 'falsy' })
      .isEmail()
      .withMessage('Ingrese un correo electrónico válido.'),
  ],
  handleValidationErrors,
  pacientesController.createPatient
);

// RF-2.4: Editar paciente (Médico y Administrador)
router.put(
  '/:id',
  authorizeRoles('administrador', 'medico'),
  [
    param('id').isUUID().withMessage('ID de paciente inválido.'),
    body('nombres').optional().trim().isLength({ min: 2, max: 100 }),
    body('apellidos').optional().trim().isLength({ min: 2, max: 100 }),
    body('fecha_nacimiento').optional().isISO8601(),
    body('correo').optional({ values: 'falsy' }).isEmail(),
  ],
  handleValidationErrors,
  pacientesController.updatePatient
);

// RB-2: Eliminación lógica de paciente (Solo Administrador)
router.delete(
  '/:id',
  authorizeRoles('administrador'),
  [param('id').isUUID().withMessage('ID de paciente inválido.')],
  handleValidationErrors,
  pacientesController.deletePatient
);

module.exports = router;

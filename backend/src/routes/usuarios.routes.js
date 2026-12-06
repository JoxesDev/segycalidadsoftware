const express = require('express');
const { body, param } = require('express-validator');
const usuariosController = require('../controllers/usuarios.controller');
const { authenticate, authorizeRoles } = require('../middlewares/auth');
const { handleValidationErrors } = require('../middlewares/validate');

const router = express.Router();

// Todas las rutas de gestión de usuarios requieren rol Administrador (RF-2.6, RF-2.7, RF-2.8)
router.use(authenticate, authorizeRoles('administrador'));

router.get('/', usuariosController.listUsers);

router.get(
  '/:id',
  [param('id').isUUID().withMessage('ID de usuario inválido.')],
  handleValidationErrors,
  usuariosController.getUserById
);

router.post(
  '/',
  [
    body('nombre_usuario')
      .trim()
      .isLength({ min: 3, max: 60 })
      .matches(/^[a-zA-Z0-9._-]+$/),
    body('correo').trim().isEmail().withMessage('Correo electrónico inválido.'),
    body('nombre_completo')
      .trim()
      .isLength({ min: 2, max: 150 })
      .withMessage('El nombre completo es obligatorio.'),
    body('contrasena').notEmpty().withMessage('La contraseña es requerida.'),
    body('rol')
      .optional()
      .isIn(['administrador', 'medico', 'paciente'])
      .withMessage('Rol no permitido.'),
  ],
  handleValidationErrors,
  usuariosController.createUser
);

router.put(
  '/:id',
  [
    param('id').isUUID().withMessage('ID de usuario inválido.'),
    body('correo').optional().trim().isEmail().withMessage('Correo electrónico inválido.'),
    body('nombre_completo').optional().trim().isLength({ min: 2, max: 150 }),
    body('rol').optional().isIn(['administrador', 'medico', 'paciente']),
    body('activo').optional().isBoolean(),
  ],
  handleValidationErrors,
  usuariosController.updateUser
);

router.delete(
  '/:id',
  [param('id').isUUID().withMessage('ID de usuario inválido.')],
  handleValidationErrors,
  usuariosController.deleteUser
);

module.exports = router;

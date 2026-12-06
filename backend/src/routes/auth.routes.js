const express = require('express');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth');
const { handleValidationErrors } = require('../middlewares/validate');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 200 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Demasiadas solicitudes',
    message: 'Ha realizado demasiados intentos. Espere unos minutos antes de reintentar.',
  },
});

router.post(
  '/login',
  authLimiter,
  [
    body('nombre_usuario')
      .trim()
      .notEmpty()
      .withMessage('El nombre de usuario es obligatorio.')
      .isLength({ min: 3, max: 60 }),
    body('contrasena').notEmpty().withMessage('La contraseña es requerida.'),
  ],
  handleValidationErrors,
  authController.login
);

router.post(
  '/register',
  authLimiter,
  [
    body('nombre_usuario')
      .trim()
      .isLength({ min: 3, max: 60 })
      .withMessage('El usuario debe tener entre 3 y 60 caracteres.')
      .matches(/^[a-zA-Z0-9._-]+$/)
      .withMessage('Solo se permiten letras, números, punto, guion y guion bajo.'),
    body('correo')
      .trim()
      .isEmail()
      .withMessage('Ingrese un correo electrónico válido.'),
    body('contrasena')
      .notEmpty()
      .withMessage('La contraseña es requerida.'),
    body('nombre_completo')
      .optional()
      .trim()
      .isLength({ min: 2, max: 150 })
      .withMessage('El nombre completo debe tener entre 2 y 150 caracteres.'),
  ],
  handleValidationErrors,
  authController.register
);

router.post('/refresh', authController.refresh);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);

module.exports = router;

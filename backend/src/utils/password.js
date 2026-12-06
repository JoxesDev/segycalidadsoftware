const bcrypt = require('bcryptjs');
const config = require('../config/env');

/**
 * Valida la política de contraseñas (Sec. 2.4):
 * - Largo mínimo configurable (por defecto 12 caracteres)
 * - Al menos 1 mayúscula, 1 minúscula, 1 número y 1 símbolo
 */
const validatePasswordPolicy = (password) => {
  const errors = [];
  const minLen = config.passwordMinLength;

  if (typeof password !== 'string') {
    return { valid: false, errors: ['La contraseña es requerida.'] };
  }

  if (password.length < minLen) {
    errors.push(`Debe tener al menos ${minLen} caracteres.`);
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Debe incluir al menos una letra mayúscula.');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Debe incluir al menos una letra minúscula.');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Debe incluir al menos un número.');
  }
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password)) {
    errors.push('Debe incluir al menos un símbolo especial.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

const hashPassword = async (plainPassword) => {
  const salt = await bcrypt.genSalt(config.bcryptRounds);
  return bcrypt.hash(plainPassword, salt);
};

const verifyPassword = async (plainPassword, hash) => {
  return bcrypt.compare(plainPassword, hash);
};

module.exports = {
  validatePasswordPolicy,
  hashPassword,
  verifyPassword,
};

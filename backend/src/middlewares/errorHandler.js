const multer = require('multer');
const config = require('../config/env');
const logger = require('../utils/logger');

const notFoundHandler = (req, res) => {
  res.status(404).json({
    error: 'Recurso no encontrado',
    message: `La ruta ${req.method} ${req.originalUrl} no existe en esta API.`,
  });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'Archivo demasiado grande',
        message: `Cada archivo no puede superar los ${Math.round(
          config.maxFileSizeBytes / (1024 * 1024)
        )} MB.`,
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        error: 'Demasiados archivos',
        message: `Puede adjuntar un máximo de ${config.maxFilesPerExam} archivos por operación.`,
      });
    }
    return res.status(400).json({
      error: 'Error al subir archivo',
      message: err.message,
    });
  }

  // Errores conocidos de PostgreSQL (duplicados, UUID inválido)
  if (err.code === '23505') {
    return res.status(409).json({
      error: 'Registro duplicado',
      message: 'Ya existe un registro con los mismos datos únicos (RUT, usuario o correo).',
    });
  }
  if (err.code === '22P02') {
    return res.status(400).json({
      error: 'Identificador inválido',
      message: 'El identificador proporcionado no tiene un formato válido.',
    });
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    logger.error('Error interno en el servidor', {
      path: req.originalUrl,
      method: req.method,
      error: err.message,
    });
  }

  return res.status(statusCode).json({
    error: statusCode >= 500 ? 'Error interno del servidor' : err.name || 'Error de solicitud',
    message:
      statusCode >= 500 && config.isProduction
        ? 'Ocurrió un problema inesperado. Por favor intente nuevamente más tarde.'
        : err.message || 'Error procesando la solicitud.',
  });
};

module.exports = {
  notFoundHandler,
  errorHandler,
};

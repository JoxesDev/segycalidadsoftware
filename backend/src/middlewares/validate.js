const { validationResult } = require('express-validator');

/**
 * Elimina patrones peligrosos de XSS en entradas de texto en tiempo lineal O(n),
 * evitando expresiones regulares vulnerables a ReDoS (S5852 / NFR-SEG-5).
 */
const stripDangerousTags = (value) => {
  if (typeof value !== 'string') return value;

  let result = value;
  let lower = result.toLowerCase();

  // Eliminar bloques <script>...</script> en tiempo lineal sin backtracking
  let startIdx = lower.indexOf('<script');
  while (startIdx !== -1) {
    const endTag = lower.indexOf('</script>', startIdx);
    if (endTag === -1) {
      result = result.slice(0, startIdx);
      break;
    }
    result = result.slice(0, startIdx) + result.slice(endTag + 9);
    lower = result.toLowerCase();
    startIdx = lower.indexOf('<script');
  }

  return result
    .replaceAll(/<\/?(?:iframe|object|embed|svg|math)\b[^>]*>/gi, '')
    .replaceAll(/javascript:/gi, '')
    .trim();
};

const sanitizeObject = (obj) => {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') return stripDangerousTags(obj);
  if (Array.isArray(obj)) return obj.map(sanitizeObject);
  if (typeof obj === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(obj)) {
      const lowerKey = key.toLowerCase();
      if (lowerKey.includes('password') || lowerKey.includes('contrasena')) {
        clean[key] = val; // No alterar contraseñas antes de validar/hashear
      } else {
        clean[key] = sanitizeObject(val);
      }
    }
    return clean;
  }
  return obj;
};

const sanitizeRequestBody = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  next();
};

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Error de validación',
      message: 'Revise los campos ingresados antes de continuar.',
      details: errors.array().map((e) => ({
        field: e.path,
        message: e.msg,
      })),
    });
  }
  return next();
};

module.exports = {
  stripDangerousTags,
  sanitizeRequestBody,
  handleValidationErrors,
};

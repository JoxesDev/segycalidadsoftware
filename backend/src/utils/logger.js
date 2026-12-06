const REDACTED_KEYS = [
  'password',
  'contrasena',
  'contraseña',
  'password_hash',
  'token',
  'accessToken',
  'refreshToken',
  'authorization',
  'cookie',
  'secret',
];

const sanitizeMeta = (meta) => {
  if (!meta || typeof meta !== 'object') return meta;
  if (Array.isArray(meta)) return meta.map(sanitizeMeta);

  const clean = {};
  for (const [key, value] of Object.entries(meta)) {
    const lowerKey = key.toLowerCase();
    if (REDACTED_KEYS.some((rk) => lowerKey.includes(rk.toLowerCase()))) {
      clean[key] = '[REDACTED]';
    } else if (value && typeof value === 'object') {
      clean[key] = sanitizeMeta(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
};

const writeLog = (level, message, meta = {}) => {
  if (process.env.NODE_ENV === 'test' && level === 'info') return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: 'cuidarte-plus-api',
    message,
    ...(Object.keys(meta || {}).length > 0 ? { meta: sanitizeMeta(meta) } : {}),
  };
  const output = JSON.stringify(entry);
  if (level === 'error') {
    console.error(output);
  } else if (level === 'warn') {
    console.warn(output);
  } else {
    console.log(output);
  }
};

module.exports = {
  info: (msg, meta) => writeLog('info', msg, meta),
  warn: (msg, meta) => writeLog('warn', msg, meta),
  error: (msg, meta) => writeLog('error', msg, meta),
  sanitizeMeta,
};

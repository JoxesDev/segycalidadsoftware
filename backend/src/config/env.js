const crypto = require('crypto');
const path = require('path');
require('dotenv').config();

const parseOrigins = (raw) =>
  (raw || 'http://localhost:5173,http://localhost:8080,https://localhost:8443')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

// Claves efímeras seguras para pruebas/desarrollo cuando no se inyectan por entorno (evita secretos embebidos S2068/S6418)
const ephemeralKey = () => crypto.randomBytes(32).toString('hex');

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number.parseInt(process.env.PORT || '4000', 10),
  databaseUrl: process.env.DATABASE_URL || '',
  dbHost: process.env.DB_HOST || '',
  dbPort: Number.parseInt(process.env.DB_PORT || '5432', 10),
  dbUser: process.env.DB_USER || '',
  dbPassword: process.env.DB_PASSWORD || '',
  dbName: process.env.DB_NAME || '',
  dbSsl: process.env.DB_SSL === 'true',
  jwtSecret: process.env.JWT_SECRET || ephemeralKey(),
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || ephemeralKey(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  dataEncryptionKey: process.env.DATA_ENCRYPTION_KEY || ephemeralKey(),
  passwordMinLength: Number.parseInt(process.env.PASSWORD_MIN_LENGTH || '12', 10),
  bcryptRounds: Number.parseInt(process.env.BCRYPT_ROUNDS || '10', 10),
  corsOrigins: parseOrigins(process.env.CORS_ORIGIN),
  storageDir: path.resolve(
    process.cwd(),
    process.env.STORAGE_DIR || './storage/documentos'
  ),
  // Máximo 8 MB por archivo (cumple límite seguro S5693 de SonarQube)
  maxFileSizeBytes:
    Number.parseInt(process.env.MAX_FILE_SIZE_MB || '8', 10) * 1024 * 1024,
  maxFilesPerExam: Number.parseInt(process.env.MAX_FILES_PER_EXAM || '5', 10),
  tlsEnabled: process.env.TLS_ENABLED === 'true',
  tlsKeyPath: process.env.TLS_KEY_PATH || '',
  tlsCertPath: process.env.TLS_CERT_PATH || '',
  autoSeed: process.env.AUTO_SEED === 'true',
};

module.exports = config;

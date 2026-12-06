const crypto = require('crypto');
const config = require('../config/env');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // Estándar NIST para GCM
const AUTH_TAG_LENGTH = 16;

const getKeyBuffer = () => {
  const hexKey = config.dataEncryptionKey;
  if (/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    return Buffer.from(hexKey, 'hex');
  }
  return crypto.createHash('sha256').update(hexKey).digest();
};

/**
 * Cifra un texto sensible en reposo usando AES-256-GCM.
 * Formato resultante: ivHex:authTagHex:cipherTextHex
 */
const encryptText = (plainText) => {
  if (plainText === null || plainText === undefined || plainText === '') {
    return null;
  }
  const key = getKeyBuffer();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(String(plainText), 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
};

/**
 * Descifra un texto previamente cifrado con encryptText.
 */
const decryptText = (payload) => {
  if (!payload || typeof payload !== 'string') return null;
  const parts = payload.split(':');
  if (parts.length !== 3) {
    // Fallback defensivo si existieran datos previos sin cifrar
    return payload;
  }
  const [ivHex, authTagHex, encryptedHex] = parts;
  const key = getKeyBuffer();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
};

/**
 * Cifra un Buffer de archivo en reposo (NFR-SEG-3 / RF-4.4).
 * Formato binario: [12 bytes IV][16 bytes AuthTag][N bytes Ciphertext]
 */
const encryptBuffer = (buffer) => {
  const key = getKeyBuffer();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]);
};

/**
 * Descifra un Buffer de archivo cifrado con encryptBuffer.
 */
const decryptBuffer = (encryptedBuffer) => {
  const key = getKeyBuffer();
  const iv = encryptedBuffer.subarray(0, IV_LENGTH);
  const authTag = encryptedBuffer.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = encryptedBuffer.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
};

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

module.exports = {
  encryptText,
  decryptText,
  encryptBuffer,
  decryptBuffer,
  sha256,
};

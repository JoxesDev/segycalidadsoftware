const {
  encryptText,
  decryptText,
  encryptBuffer,
  decryptBuffer,
  sha256,
} = require('../src/utils/crypto');
const {
  validatePasswordPolicy,
  hashPassword,
  verifyPassword,
} = require('../src/utils/password');
const { validateRut, formatRut } = require('../src/utils/rut');
const { stripDangerousTags } = require('../src/middlewares/validate');
const { verifyMagicBytes } = require('../src/middlewares/upload');
const logger = require('../src/utils/logger');

describe('Utilidades de Seguridad y Calidad - Cuidarte+', () => {
  describe('Validación de RUT Chileno (Módulo 11)', () => {
    test('acepta y formatea RUTs chilenos válidos incluyendo dígito verificador K', () => {
      expect(validateRut('7.654.321-6')).toBe(true);
      expect(validateRut('11111111-1')).toBe(true);
      expect(validateRut('14876543-K')).toBe(true);
      expect(formatRut('76543216')).toBe('7.654.321-6');
    });

    test('rechaza RUTs con dígito verificador incorrecto o formato inválido', () => {
      expect(validateRut('7.654.321-0')).toBe(false);
      expect(validateRut('123')).toBe(false);
      expect(validateRut('abc-def')).toBe(false);
    });
  });

  describe('Política de Contraseñas y Bcrypt (Sec. 2.4 / NFR-SEG-2)', () => {
    test('rechaza contraseñas débiles que no cumplen 12+ caracteres, mayús, minús, número y símbolo', () => {
      expect(validatePasswordPolicy('short1!A').valid).toBe(false);
      expect(validatePasswordPolicy('sinmayusculas123!').valid).toBe(false);
      expect(validatePasswordPolicy('SINMINUSCULAS123!').valid).toBe(false);
      expect(validatePasswordPolicy('SinNumerosSegura!').valid).toBe(false);
      expect(validatePasswordPolicy('SinSimboloSegura123').valid).toBe(false);
    });

    test('acepta contraseñas robustas y verifica hash bcrypt correctamente', async () => {
      const strong = 'CuidarteSegura#2026';
      expect(validatePasswordPolicy(strong).valid).toBe(true);

      const hash = await hashPassword(strong);
      expect(hash).not.toBe(strong);
      expect(hash.startsWith('$2')).toBe(true);
      expect(await verifyPassword(strong, hash)).toBe(true);
      expect(await verifyPassword('OtraClave#2026', hash)).toBe(false);
    });
  });

  describe('Cifrado AES-256-GCM en Reposo (NFR-SEG-3)', () => {
    test('cifra y descifra textos sensibles con IV aleatorio distinto cada vez', () => {
      const secret = 'Av. Los Leones 1420, Providencia - Hipertensión';
      const enc1 = encryptText(secret);
      const enc2 = encryptText(secret);

      expect(enc1).not.toBe(secret);
      expect(enc1).not.toBe(enc2); // IV único por cifrado
      expect(decryptText(enc1)).toBe(secret);
      expect(decryptText(enc2)).toBe(secret);
    });

    test('cifra y descifra buffers de archivos y detecta manipulación', () => {
      const original = Buffer.from('%PDF-1.4 contenido clínico confidencial');
      const encrypted = encryptBuffer(original);
      expect(encrypted.equals(original)).toBe(false);

      const decrypted = decryptBuffer(encrypted);
      expect(decrypted.equals(original)).toBe(true);
      expect(sha256(decrypted)).toBe(sha256(original));

      // Alterar un byte del texto cifrado debe invalidar el AuthTag GCM
      const tampered = Buffer.from(encrypted);
      tampered[tampered.length - 1] ^= 0xff;
      expect(() => decryptBuffer(tampered)).toThrow();
    });
  });

  describe('Protección XSS, Magic Bytes y Log Seguro (NFR-SEG-5 / NFR-SEG-6)', () => {
    test('sanea etiquetas script y payloads XSS en textos de entrada', () => {
      const input = 'Hola <script>alert("xss")</script> <b>mundo</b>';
      const cleaned = stripDangerousTags(input);
      expect(cleaned).not.toContain('<script>');
      expect(cleaned).not.toContain('alert(');
    });

    test('verifica magic bytes de archivos PDF y PNG y rechaza falsificaciones', () => {
      const validPdf = Buffer.from('%PDF-1.7\n...');
      const fakePdf = Buffer.from('MZ\x90\x00ejecutable');
      const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);

      expect(verifyMagicBytes(validPdf, '.pdf')).toBe(true);
      expect(verifyMagicBytes(fakePdf, '.pdf')).toBe(false);
      expect(verifyMagicBytes(validPng, '.png')).toBe(true);
    });

    test('redacta credenciales y tokens en metadatos de log', () => {
      const safe = logger.sanitizeMeta({
        usuario: 'admin',
        contrasena: 'AdminCuidarte#2026',
        accessToken: 'eyJhbGciOiJIUzI1NiJ9.xxx',
      });
      expect(safe.usuario).toBe('admin');
      expect(safe.contrasena).toBe('[REDACTED]');
      expect(safe.accessToken).toBe('[REDACTED]');
    });
  });
});

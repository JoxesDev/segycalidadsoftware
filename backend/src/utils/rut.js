/**
 * Utilidades de validación y formateo de RUT Chileno (módulo 11).
 */

const cleanRut = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/[^0-9kK]/g, '').toUpperCase();
};

const computeVerifierDigit = (bodyStr) => {
  let sum = 0;
  let multiplier = 2;
  for (let i = bodyStr.length - 1; i >= 0; i -= 1) {
    sum += parseInt(bodyStr[i], 10) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }
  const remainder = 11 - (sum % 11);
  if (remainder === 11) return '0';
  if (remainder === 10) return 'K';
  return String(remainder);
};

const validateRut = (raw) => {
  const cleaned = cleanRut(raw);
  if (cleaned.length < 8 || cleaned.length > 9) return false;
  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);
  if (!/^\d+$/.test(body)) return false;
  return computeVerifierDigit(body) === dv;
};

const formatRut = (raw) => {
  const cleaned = cleanRut(raw);
  if (cleaned.length < 2) return raw || '';
  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);
  const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedBody}-${dv}`;
};

module.exports = {
  cleanRut,
  computeVerifierDigit,
  validateRut,
  formatRut,
};

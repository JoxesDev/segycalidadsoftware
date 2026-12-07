const path = require('path');
const multer = require('multer');
const config = require('../config/env');

// Formatos permitidos según RF-4.3: PDF, DOC/DOCX, PPT/PPTX, JPG, PNG
const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.jpg',
  '.jpeg',
  '.png',
]);

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg',
  'image/png',
]);

/**
 * Verifica los magic bytes básicos del archivo para impedir suplantación de extensión.
 */
const verifyMagicBytes = (buffer, extension) => {
  if (!buffer || buffer.length < 4) return false;
  const hex4 = buffer.subarray(0, 4).toString('hex').toLowerCase();
  const ext = extension.toLowerCase();

  if (ext === '.pdf') return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  if (ext === '.png') return hex4 === '89504e47';
  if (ext === '.jpg' || ext === '.jpeg') return hex4.startsWith('ffd8ff');
  if (ext === '.docx' || ext === '.pptx') return hex4 === '504b0304'; // ZIP OOXML
  if (ext === '.doc' || ext === '.ppt') return hex4 === 'd0cf11e0'; // OLE2 Compound
  return false;
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8000000, // 8 MB literal seguro (cumple S5693 SonarQube)
    files: config.maxFilesPerExam,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error(
        'Formato de archivo no permitido. Solo se aceptan archivos PDF, DOC, DOCX, PPT, PPTX, JPG o PNG.'
      );
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

module.exports = {
  upload,
  verifyMagicBytes,
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
};

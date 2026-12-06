const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const db = require('../config/db');
const config = require('../config/env');
const { hashPassword } = require('../utils/password');
const { encryptText, encryptBuffer, sha256 } = require('../utils/crypto');
const logger = require('../utils/logger');

/**
 * Construye un archivo PDF válido mínimo con texto legible para demostración clínica.
 */
const buildSamplePdfBuffer = (title, subtitle, bodyLine) => {
  const safe = (str) =>
    String(str)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[()\\]/g, '');

  const streamContent = [
    'BT',
    '/F1 18 Tf',
    '50 750 Td',
    `(${safe(title)}) Tj`,
    '/F1 12 Tf',
    '0 -28 Td',
    `(${safe(subtitle)}) Tj`,
    '0 -26 Td',
    `(${safe(bodyLine)}) Tj`,
    '0 -24 Td',
    '(Documento protegido con cifrado AES-256-GCM en Cuidarte+ - CreaLab SpA) Tj',
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(streamContent, 'utf8')} >> stream\n${streamContent}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
};

const runSeed = async () => {
  const existingUsers = await db.query('SELECT COUNT(*)::int AS total FROM usuarios');
  if (existingUsers.rows[0].total > 0) {
    logger.info('Base de datos ya inicializada; se omite seed automático.');
    return;
  }

  logger.info('Ejecutando carga inicial de datos de prueba para Cuidarte+...');

  const rolesRes = await db.query('SELECT id, nombre FROM roles');
  const roleMap = Object.fromEntries(rolesRes.rows.map((r) => [r.nombre, r.id]));

  const empresasRes = await db.query('SELECT id FROM empresas ORDER BY id ASC');
  const emp1 = empresasRes.rows[0]?.id || 1;
  const emp2 = empresasRes.rows[1]?.id || emp1;

  // Contraseñas cumplen política de 12+ caracteres, mayúscula, minúscula, número y símbolo
  const adminHash = await hashPassword('AdminCuidarte#2026');
  const medicoHash = await hashPassword('MedicoCuidarte#2026');
  const pacienteHash = await hashPassword('PacienteCuidarte#2026');

  const adminRes = await db.query(
    `INSERT INTO usuarios (nombre_usuario, correo, password_hash, nombre_completo, rut, rol_id)
     VALUES ('admin', 'admin@cuidarte.cl', $1, 'Sebastián Rojas Morales', '15.432.198-5', $2)
     RETURNING id`,
    [adminHash, roleMap.administrador]
  );
  const adminId = adminRes.rows[0].id;

  const medicoRes = await db.query(
    `INSERT INTO usuarios (nombre_usuario, correo, password_hash, nombre_completo, rut, rol_id)
     VALUES ('dr.araya', 'roberto.araya@cuidarte.cl', $1, 'Dr. Roberto Araya Fuentes', '14.876.543-K', $2)
     RETURNING id`,
    [medicoHash, roleMap.medico]
  );
  const medicoId = medicoRes.rows[0].id;

  const pacienteUserRes = await db.query(
    `INSERT INTO usuarios (nombre_usuario, correo, password_hash, nombre_completo, rut, rol_id)
     VALUES ('rosa.soto', 'rosa.soto@cuidarte.cl', $1, 'Rosa Amelia Soto Contreras', '7.654.321-6', $2)
     RETURNING id`,
    [pacienteHash, roleMap.paciente]
  );
  const pacienteUserId = pacienteUserRes.rows[0].id;

  // Asignación de empresas (Sec. 2.3)
  await db.query(
    `INSERT INTO usuario_empresas (usuario_id, empresa_id) VALUES
     ($1, $4), ($1, $5),
     ($2, $4), ($2, $5),
     ($3, $4)
     ON CONFLICT DO NOTHING`,
    [adminId, medicoId, pacienteUserId, emp1, emp2]
  );

  // Pacientes iniciales (incluyendo adultos mayores con datos sensibles cifrados AES-256-GCM)
  const pat1Res = await db.query(
    `INSERT INTO pacientes
      (usuario_id, empresa_id, rut, nombres, apellidos, fecha_nacimiento, correo,
       telefono_cifrado, direccion_cifrada, prevision, grupo_sanguineo, antecedentes_cifrados, creado_por)
     VALUES ($1, $2, '7.654.321-6', 'Rosa Amelia', 'Soto Contreras', '1954-08-15', 'rosa.soto@cuidarte.cl',
             $3, $4, 'FONASA B', 'O+', $5, $6)
     RETURNING id`,
    [
      pacienteUserId,
      emp1,
      encryptText('+56 9 8234 5510'),
      encryptText('Av. Los Leones 1420, Depto 304, Providencia'),
      encryptText('Hipertensión arterial controlada con Losartán 50mg. Sin alergias medicamentosas.'),
      medicoId,
    ]
  );
  const pat1Id = pat1Res.rows[0].id;

  const pat2Res = await db.query(
    `INSERT INTO pacientes
      (empresa_id, rut, nombres, apellidos, fecha_nacimiento, correo,
       telefono_cifrado, direccion_cifrada, prevision, grupo_sanguineo, antecedentes_cifrados, creado_por)
     VALUES ($1, '8.112.445-0', 'Héctor Manuel', 'Valenzuela Díaz', '1951-03-22', 'hector.valenzuela@ejemplo.cl',
             $2, $3, 'FONASA C', 'A+', $4, $5)
     RETURNING id`,
    [
      emp2,
      encryptText('+56 9 7654 2219'),
      encryptText('Pasaje Los Robles 89, Ñuñoa'),
      encryptText('Diabetes Mellitus tipo 2 en control semestral.'),
      medicoId,
    ]
  );
  const pat2Id = pat2Res.rows[0].id;

  // Exámenes médicos iniciales
  const ex1Res = await db.query(
    `INSERT INTO examenes_medicos
      (paciente_id, medico_id, empresa_id, tipo_examen, categoria, fecha_examen, laboratorio, estado, observaciones_cifradas)
     VALUES ($1, $2, $3, 'Perfil Bioquímico y Lipídico Completo', 'Laboratorio Clínico', '2026-06-10',
             'Laboratorio Central Cuidarte+', 'disponible', $4)
     RETURNING id`,
    [
      pat1Id,
      medicoId,
      emp1,
      encryptText('Colesterol total 184 mg/dL, glicemia en ayunas 92 mg/dL. Valores dentro de parámetros esperados.'),
    ]
  );
  const ex1Id = ex1Res.rows[0].id;

  const ex2Res = await db.query(
    `INSERT INTO examenes_medicos
      (paciente_id, medico_id, empresa_id, tipo_examen, categoria, fecha_examen, laboratorio, estado, observaciones_cifradas)
     VALUES ($1, $2, $3, 'Electrocardiograma de Reposo', 'Cardiología', '2026-06-18',
             'Unidad Cardiológica Providencia', 'revisado', $4)
     RETURNING id`,
    [
      pat1Id,
      medicoId,
      emp1,
      encryptText('Ritmo sinusal regular 70 lpm. Sin alteraciones agudas de repolarización.'),
    ]
  );
  const ex2Id = ex2Res.rows[0].id;

  const ex3Res = await db.query(
    `INSERT INTO examenes_medicos
      (paciente_id, medico_id, empresa_id, tipo_examen, categoria, fecha_examen, laboratorio, estado, observaciones_cifradas)
     VALUES ($1, $2, $3, 'Hemoglobina Glicosilada (HbA1c)', 'Endocrinología', '2026-06-20',
             'Laboratorio CreaLab Ñuñoa', 'disponible', $4)
     RETURNING id`,
    [
      pat2Id,
      medicoId,
      emp2,
      encryptText('HbA1c 6.4%. Buen control metabólico, mantener dosis actual y control en 6 meses.'),
    ]
  );
  const ex3Id = ex3Res.rows[0].id;

  // Crear documentos PDF reales cifrados en almacenamiento interno
  await fs.mkdir(config.storageDir, { recursive: true });
  const sampleDocs = [
    {
      examenId: ex1Id,
      filename: 'Perfil_Lipidico_Rosa_Soto.pdf',
      title: 'Cuidarte+ - Informe de Laboratorio Clinico',
      subtitle: 'Paciente: Rosa Amelia Soto Contreras (RUT 7.654.321-6)',
      body: 'Examen: Perfil Bioquimico y Lipidico - Glicemia 92 mg/dL - Colesterol 184 mg/dL.',
    },
    {
      examenId: ex2Id,
      filename: 'Electrocardiograma_Rosa_Soto.pdf',
      title: 'Cuidarte+ - Informe de Cardiologia',
      subtitle: 'Paciente: Rosa Amelia Soto Contreras (RUT 7.654.321-6)',
      body: 'Examen: Electrocardiograma de Reposo - Ritmo sinusal regular 70 lpm.',
    },
    {
      examenId: ex3Id,
      filename: 'HbA1c_Hector_Valenzuela.pdf',
      title: 'Cuidarte+ - Informe de Endocrinologia',
      subtitle: 'Paciente: Hector Manuel Valenzuela Diaz (RUT 8.112.445-0)',
      body: 'Examen: Hemoglobina Glicosilada HbA1c - Resultado: 6.4% (Control adecuado).',
    },
  ];

  for (const item of sampleDocs) {
    const pdfBuffer = buildSamplePdfBuffer(item.title, item.subtitle, item.body);
    const encrypted = encryptBuffer(pdfBuffer);
    const storageName = `${crypto.randomUUID()}.enc`;
    await fs.writeFile(path.join(config.storageDir, storageName), encrypted, { mode: 0o600 });

    await db.query(
      `INSERT INTO documentos_medicos
        (examen_id, nombre_original, nombre_storage, mime_type, extension, tamano_bytes, sha256_hash, cifrado, subido_por)
       VALUES ($1, $2, $3, 'application/pdf', 'PDF', $4, $5, TRUE, $6)`,
      [
        item.examenId,
        item.filename,
        storageName,
        pdfBuffer.length,
        sha256(pdfBuffer),
        medicoId,
      ]
    );
  }

  // Registros iniciales de auditoría
  await db.query(
    `INSERT INTO auditoria (usuario_id, nombre_usuario, rol, accion, entidad, entidad_id, nivel, detalle, ip_origen)
     VALUES
       ($1, 'admin', 'administrador', 'INICIALIZACION_SISTEMA', 'sistema', NULL, 'INFO', '{"version":"2.0.0"}'::jsonb, '127.0.0.1'),
       ($2, 'dr.araya', 'medico', 'CREAR_PACIENTE', 'pacientes', $3, 'INFO', '{"rut":"7.654.321-6"}'::jsonb, '127.0.0.1'),
       ($2, 'dr.araya', 'medico', 'CREAR_EXAMEN', 'examenes_medicos', $4, 'INFO', '{"tipo_examen":"Perfil Bioquímico y Lipídico Completo"}'::jsonb, '127.0.0.1')`,
    [adminId, medicoId, pat1Id, ex1Id]
  );

  logger.info('Datos de prueba de Cuidarte+ cargados correctamente.');
};

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error('Error ejecutando seed', { error: err.message });
      process.exit(1);
    });
}

module.exports = { runSeed, buildSamplePdfBuffer };

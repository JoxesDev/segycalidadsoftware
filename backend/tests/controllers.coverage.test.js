const fs = require('fs/promises');
const path = require('path');
const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  getClient: jest.fn(),
  checkConnection: jest.fn(),
  pool: { end: jest.fn() },
}));

const db = require('../src/config/db');
const app = require('../src/app');
const config = require('../src/config/env');
const { encryptBuffer, encryptText, sha256 } = require('../src/utils/crypto');

const IDS = {
  admin: '11111111-1111-4111-8111-111111111111',
  medico: '22222222-2222-4222-8222-222222222222',
  pacienteUser: '33333333-3333-4333-8333-333333333333',
  paciente: '44444444-4444-4444-8444-444444444444',
  examen: '55555555-5555-4555-8555-555555555555',
  documento: '66666666-6666-4666-8666-666666666666',
};

const makeToken = (user) =>
  jwt.sign(
    { sub: user.id, username: user.nombre_usuario, rol: user.rol, jti: 'jti-cov-1' },
    config.jwtSecret,
    { expiresIn: '15m' }
  );

const mockAuth = (user) => {
  db.query
    .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // revoked_tokens
    .mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: user.id,
          nombre_usuario: user.nombre_usuario,
          correo: `${user.nombre_usuario}@cuidarte.cl`,
          nombre_completo: user.nombre_usuario,
          activo: true,
          rol: user.rol,
        },
      ],
    })
    .mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 1, nombre: 'Centro Médico Cuidarte+' }],
    });
};

const ADMIN = { id: IDS.admin, nombre_usuario: 'admin', rol: 'administrador' };
const MEDICO = { id: IDS.medico, nombre_usuario: 'dr.araya', rol: 'medico' };
const PACIENTE = { id: IDS.pacienteUser, nombre_usuario: 'rosa.soto', rol: 'paciente' };

describe('Cobertura Integral de Controladores y Reglas de Negocio - Cuidarte+', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Auth: Registro, Refresh y Perfil', () => {
    test('RF-2.1: registra un nuevo paciente con rol por defecto y emite tokens', async () => {
      const mockClient = {
        query: jest
          .fn()
          .mockResolvedValueOnce({}) // BEGIN
          .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // duplicado
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 3, nombre: 'paciente' }] }) // rol
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] }) // empresa
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [
              {
                id: IDS.pacienteUser,
                nombre_usuario: 'nuevo.user',
                correo: 'nuevo@cuidarte.cl',
                nombre_completo: 'Ana Pérez',
                rut: '7.654.321-6',
              },
            ],
          }) // INSERT usuario
          .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // usuario_empresas
          .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // paciente existente
          .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // INSERT paciente
          .mockResolvedValueOnce({}), // COMMIT
        release: jest.fn(),
      };
      db.getClient.mockResolvedValueOnce(mockClient);
      db.query
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // INSERT refresh_tokens
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [
            {
              id: IDS.pacienteUser,
              nombre_usuario: 'nuevo.user',
              correo: 'nuevo@cuidarte.cl',
              nombre_completo: 'Ana Pérez',
              rol: 'paciente',
              activo: true,
            },
          ],
        })
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1, nombre: 'Centro' }] })
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: IDS.paciente }] })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // auditoria

      const res = await request(app).post('/api/auth/register').send({
        nombre_usuario: 'nuevo.user',
        correo: 'nuevo@cuidarte.cl',
        nombre_completo: 'Ana Pérez',
        rut: '7.654.321-6',
        contrasena: 'ClavePaciente#2026',
        consentimiento_datos: true,
      });

      expect(res.statusCode).toBe(201);
      expect(res.body.accessToken).toBeTruthy();
      expect(res.body.user.rol).toBe('paciente');
    });

    test('RF-1.2: rota refresh token válido y bloquea refresh token revocado', async () => {
      const validRefresh = jwt.sign(
        { sub: IDS.admin, type: 'refresh', jti: 'r-1' },
        config.jwtRefreshSecret,
        { expiresIn: '7d' }
      );

      db.query
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [
            {
              id: 'rt-1',
              usuario_id: IDS.admin,
              nombre_usuario: 'admin',
              rol: 'administrador',
              activo: true,
              revocado: false,
              expira_en: new Date(Date.now() + 60000).toISOString(),
            },
          ],
        })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // revocar anterior
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // insertar nuevo

      const resOk = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: validRefresh });
      expect(resOk.statusCode).toBe(200);
      expect(resOk.body.accessToken).toBeTruthy();

      // Reutilización de token revocado -> 401 + ALERT
      db.query
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [
            {
              id: 'rt-1',
              usuario_id: IDS.admin,
              nombre_usuario: 'admin',
              rol: 'administrador',
              activo: true,
              revocado: true,
              expira_en: new Date(Date.now() + 60000).toISOString(),
            },
          ],
        })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // auditoria ALERT

      const resRevoked = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: validRefresh });
      expect(resRevoked.statusCode).toBe(401);
    });

    test('GET /api/auth/me retorna perfil autenticado', async () => {
      mockAuth(ADMIN);
      db.query
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: IDS.admin, nombre_usuario: 'admin', rol: 'administrador', activo: true }],
        })
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1, nombre: 'Centro' }] })
        .mockResolvedValueOnce({ rowCount: 0, rows: [] });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${makeToken(ADMIN)}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.user.nombre_usuario).toBe('admin');
    });
  });

  describe('Usuarios, Roles y Empresas (RF-2.6 a RF-2.8)', () => {
    test('Admin lista, crea, actualiza y elimina lógicamente usuarios', async () => {
      const token = makeToken(ADMIN);

      // GET /api/usuarios
      mockAuth(ADMIN);
      db.query.mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: IDS.medico, nombre_usuario: 'dr.araya', rol: 'medico', activo: true }],
      });
      const listRes = await request(app)
        .get('/api/usuarios?q=araya&rol=medico')
        .set('Authorization', `Bearer ${token}`);
      expect(listRes.statusCode).toBe(200);
      expect(listRes.body.total).toBe(1);

      // GET /api/usuarios/:id
      mockAuth(ADMIN);
      db.query.mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: IDS.medico, nombre_usuario: 'dr.araya', rol: 'medico' }],
      });
      const oneRes = await request(app)
        .get(`/api/usuarios/${IDS.medico}`)
        .set('Authorization', `Bearer ${token}`);
      expect(oneRes.statusCode).toBe(200);

      // POST /api/usuarios
      mockAuth(ADMIN);
      const createClient = {
        query: jest
          .fn()
          .mockResolvedValueOnce({}) // BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 2, nombre: 'medico' }] })
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: IDS.medico, nombre_usuario: 'dr.nuevo', correo: 'dr@cuidarte.cl' }],
          })
          .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // empresa
          .mockResolvedValueOnce({}), // COMMIT
        release: jest.fn(),
      };
      db.getClient.mockResolvedValueOnce(createClient);
      db.query.mockResolvedValueOnce({ rowCount: 1, rows: [] }); // auditoria
      const createRes = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${token}`)
        .send({
          nombre_usuario: 'dr.nuevo',
          correo: 'dr@cuidarte.cl',
          nombre_completo: 'Dr. Nuevo',
          rut: '14.876.543-K',
          rol: 'medico',
          contrasena: 'MedicoSeguro#2026',
          empresa_ids: [1],
        });
      expect(createRes.statusCode).toBe(201);

      // PUT /api/usuarios/:id
      mockAuth(ADMIN);
      const updateClient = {
        query: jest
          .fn()
          .mockResolvedValueOnce({}) // BEGIN
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [
              {
                id: IDS.medico,
                rol_id: 2,
                rol_actual: 'medico',
                nombre_completo: 'Dr. Araya',
                correo: 'araya@cuidarte.cl',
                rut: '14.876.543-K',
                password_hash: 'hash',
                activo: true,
              },
            ],
          })
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1, nombre: 'administrador' }] })
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: IDS.medico, nombre_usuario: 'dr.araya', activo: true }],
          })
          .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // delete empresas
          .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // insert empresa
          .mockResolvedValueOnce({}), // COMMIT
        release: jest.fn(),
      };
      db.getClient.mockResolvedValueOnce(updateClient);
      db.query.mockResolvedValueOnce({ rowCount: 1, rows: [] }); // auditoria
      const putRes = await request(app)
        .put(`/api/usuarios/${IDS.medico}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ rol: 'administrador', empresa_ids: [1] });
      expect(putRes.statusCode).toBe(200);

      // DELETE /api/usuarios/:id (auto-eliminación bloqueada)
      mockAuth(ADMIN);
      const selfDel = await request(app)
        .delete(`/api/usuarios/${IDS.admin}`)
        .set('Authorization', `Bearer ${token}`);
      expect(selfDel.statusCode).toBe(400);

      // DELETE /api/usuarios/:id (exitoso)
      mockAuth(ADMIN);
      db.query
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: IDS.medico, nombre_usuario: 'dr.araya' }] })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // revoke refresh_tokens
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // auditoria
      const delRes = await request(app)
        .delete(`/api/usuarios/${IDS.medico}`)
        .set('Authorization', `Bearer ${token}`);
      expect(delRes.statusCode).toBe(200);
    });

    test('GET /api/roles y /api/roles/empresas devuelven catálogos', async () => {
      const token = makeToken(MEDICO);
      mockAuth(MEDICO);
      db.query.mockResolvedValueOnce({ rowCount: 3, rows: [{ id: 1, nombre: 'administrador' }] });
      const r1 = await request(app).get('/api/roles').set('Authorization', `Bearer ${token}`);
      expect(r1.statusCode).toBe(200);

      mockAuth(MEDICO);
      db.query.mockResolvedValueOnce({ rowCount: 2, rows: [{ id: 1, nombre: 'Centro' }] });
      const r2 = await request(app)
        .get('/api/roles/empresas')
        .set('Authorization', `Bearer ${token}`);
      expect(r2.statusCode).toBe(200);
    });
  });

  describe('Pacientes, Exámenes, Documentos y Dashboard', () => {
    test('CRUD completo de Pacientes (create, getById, update, delete)', async () => {
      const medToken = makeToken(MEDICO);
      const admToken = makeToken(ADMIN);

      // POST /api/pacientes
      mockAuth(MEDICO);
      db.query
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // usuario vinculado
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [
            {
              id: IDS.paciente,
              rut: '7.654.321-6',
              nombres: 'Rosa',
              apellidos: 'Soto',
              fecha_nacimiento: '1954-08-15',
              telefono_cifrado: encryptText('+56912345678'),
              direccion_cifrada: encryptText('Providencia 100'),
              antecedentes_cifrados: encryptText('Control anual'),
              activo: true,
            },
          ],
        })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // auditoria

      const created = await request(app)
        .post('/api/pacientes')
        .set('Authorization', `Bearer ${medToken}`)
        .send({
          rut: '7.654.321-6',
          nombres: 'Rosa',
          apellidos: 'Soto',
          fecha_nacimiento: '1954-08-15',
          telefono: '+56912345678',
          direccion: 'Providencia 100',
          antecedentes: 'Control anual',
        });
      expect(created.statusCode).toBe(201);

      // GET /api/pacientes/:id (ficha + exámenes)
      mockAuth(MEDICO);
      db.query
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [
            {
              id: IDS.paciente,
              usuario_id: IDS.pacienteUser,
              rut: '7.654.321-6',
              nombres: 'Rosa',
              apellidos: 'Soto',
              fecha_nacimiento: '1954-08-15',
              activo: true,
            },
          ],
        })
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [
            {
              id: IDS.examen,
              paciente_id: IDS.paciente,
              tipo_examen: 'Perfil Lipídico',
              observaciones_cifradas: encryptText('Normal'),
              documentos: [],
            },
          ],
        });
      const detail = await request(app)
        .get(`/api/pacientes/${IDS.paciente}`)
        .set('Authorization', `Bearer ${medToken}`);
      expect(detail.statusCode).toBe(200);
      expect(detail.body.data.examenes).toHaveLength(1);

      // PUT /api/pacientes/:id
      mockAuth(MEDICO);
      db.query
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: IDS.paciente, rut: '7.654.321-6', nombres: 'Rosa', apellidos: 'Soto' }],
        })
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: IDS.paciente, rut: '7.654.321-6', nombres: 'Rosa Amelia', apellidos: 'Soto' }],
        })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] });
      const updated = await request(app)
        .put(`/api/pacientes/${IDS.paciente}`)
        .set('Authorization', `Bearer ${medToken}`)
        .send({ nombres: 'Rosa Amelia' });
      expect(updated.statusCode).toBe(200);

      // DELETE /api/pacientes/:id (Admin)
      mockAuth(ADMIN);
      db.query
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: IDS.paciente, rut: '7.654.321-6' }] })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] });
      const deleted = await request(app)
        .delete(`/api/pacientes/${IDS.paciente}`)
        .set('Authorization', `Bearer ${admToken}`);
      expect(deleted.statusCode).toBe(200);
    });

    test('Exámenes y Documentos: listar, crear con PDF, descargar cifrado y eliminar documento', async () => {
      const medToken = makeToken(MEDICO);
      const patToken = makeToken(PACIENTE);

      // GET /api/examenes (Paciente solo propios)
      mockAuth(PACIENTE);
      db.query.mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: IDS.examen,
            paciente_id: IDS.paciente,
            tipo_examen: 'Hemograma',
            observaciones_cifradas: encryptText('Todo bien'),
            documentos: [],
          },
        ],
      });
      const exList = await request(app)
        .get('/api/examenes?q=Hemo&estado=disponible')
        .set('Authorization', `Bearer ${patToken}`);
      expect(exList.statusCode).toBe(200);

      // GET /api/examenes/:id
      mockAuth(PACIENTE);
      db.query.mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: IDS.examen,
            paciente_id: IDS.paciente,
            paciente_usuario_id: IDS.pacienteUser,
            tipo_examen: 'Hemograma',
            observaciones_cifradas: encryptText('Todo bien'),
            documentos: [],
          },
        ],
      });
      const exOne = await request(app)
        .get(`/api/examenes/${IDS.examen}`)
        .set('Authorization', `Bearer ${patToken}`);
      expect(exOne.statusCode).toBe(200);

      // POST /api/examenes con archivo PDF válido
      mockAuth(MEDICO);
      const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF');
      const examClient = {
        query: jest
          .fn()
          .mockResolvedValueOnce({}) // BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: IDS.paciente, empresa_id: 1 }] })
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: IDS.examen, paciente_id: IDS.paciente, tipo_examen: 'ECG' }],
          })
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: IDS.documento, nombre_original: 'ecg.pdf', extension: 'PDF' }],
          })
          .mockResolvedValueOnce({}), // COMMIT
        release: jest.fn(),
      };
      db.getClient.mockResolvedValueOnce(examClient);
      db.query
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // audit SUBIR_DOCUMENTO
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // audit CREAR_EXAMEN

      const createdExam = await request(app)
        .post('/api/examenes')
        .set('Authorization', `Bearer ${medToken}`)
        .field('paciente_id', IDS.paciente)
        .field('tipo_examen', 'ECG')
        .field('fecha_examen', '2026-06-20')
        .attach('documentos', pdfBytes, { filename: 'ecg.pdf', contentType: 'application/pdf' });
      expect(createdExam.statusCode).toBe(201);

      // PUT /api/examenes/:id
      mockAuth(MEDICO);
      const updClient = {
        query: jest
          .fn()
          .mockResolvedValueOnce({})
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: IDS.examen, tipo_examen: 'ECG', categoria: 'Cardio', estado: 'disponible' }],
          })
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: IDS.examen, tipo_examen: 'ECG Revisado', estado: 'revisado' }],
          })
          .mockResolvedValueOnce({ rowCount: 0, rows: [] })
          .mockResolvedValueOnce({}),
        release: jest.fn(),
      };
      db.getClient.mockResolvedValueOnce(updClient);
      db.query.mockResolvedValueOnce({ rowCount: 1, rows: [] });
      const updatedExam = await request(app)
        .put(`/api/examenes/${IDS.examen}`)
        .set('Authorization', `Bearer ${medToken}`)
        .send({ tipo_examen: 'ECG Revisado', estado: 'revisado' });
      expect(updatedExam.statusCode).toBe(200);

      // GET /api/documentos
      mockAuth(PACIENTE);
      db.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: IDS.documento }] });
      const docsList = await request(app)
        .get('/api/documentos')
        .set('Authorization', `Bearer ${patToken}`);
      expect(docsList.statusCode).toBe(200);

      // GET /api/documentos/:id/descargar (descifrado AES-256-GCM + verificación SHA-256)
      await fs.mkdir(config.storageDir, { recursive: true });
      const tempStorageName = 'test-cov-doc.enc';
      const tempFullPath = path.join(config.storageDir, tempStorageName);
      await fs.writeFile(tempFullPath, encryptBuffer(pdfBytes));

      mockAuth(PACIENTE);
      db.query
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [
            {
              id: IDS.documento,
              examen_id: IDS.examen,
              paciente_usuario_id: IDS.pacienteUser,
              nombre_original: 'ecg.pdf',
              nombre_storage: tempStorageName,
              mime_type: 'application/pdf',
              sha256_hash: sha256(pdfBytes),
              cifrado: true,
            },
          ],
        })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // auditoria DESCARGAR_DOCUMENTO

      const dlRes = await request(app)
        .get(`/api/documentos/${IDS.documento}/descargar`)
        .set('Authorization', `Bearer ${patToken}`);
      expect(dlRes.statusCode).toBe(200);
      expect(dlRes.headers['x-content-type-options']).toBe('nosniff');
      await fs.unlink(tempFullPath);

      // DELETE /api/documentos/:id
      mockAuth(MEDICO);
      db.query
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: IDS.documento, examen_id: IDS.examen, nombre_original: 'ecg.pdf' }],
        })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] });
      const delDoc = await request(app)
        .delete(`/api/documentos/${IDS.documento}`)
        .set('Authorization', `Bearer ${medToken}`);
      expect(delDoc.statusCode).toBe(200);
    });

    test('GET /api/dashboard responde según rol (paciente y administrador) y 404 en ruta inexistente', async () => {
      mockAuth(PACIENTE);
      db.query
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ total_examenes: 2, total_documentos: 2 }] })
        .mockResolvedValueOnce({ rowCount: 0, rows: [] });
      const patDash = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${makeToken(PACIENTE)}`);
      expect(patDash.statusCode).toBe(200);

      mockAuth(ADMIN);
      db.query
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ total_pacientes: 2, total_examenes: 3, alertas_seguridad: 1 }],
        })
        .mockResolvedValueOnce({ rowCount: 0, rows: [] })
        .mockResolvedValueOnce({ rowCount: 0, rows: [] });
      const admDash = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${makeToken(ADMIN)}`);
      expect(admDash.statusCode).toBe(200);

      const notFound = await request(app).get('/api/ruta-inexistente');
      expect(notFound.statusCode).toBe(404);
    });

    test('Cobertura de ramas de validación en updateUser, updatePatient y registro con vínculo existente', async () => {
      const admToken = makeToken(ADMIN);
      const medToken = makeToken(MEDICO);

      // 1. updateUser con RUT inválido -> 400
      mockAuth(ADMIN);
      db.getClient.mockResolvedValueOnce({
        query: jest
          .fn()
          .mockResolvedValueOnce({})
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: IDS.medico, rol_id: 2, rol_actual: 'medico', rut: '14.876.543-K', password_hash: 'h', activo: true }],
          })
          .mockResolvedValueOnce({}),
        release: jest.fn(),
      });
      const badRutUser = await request(app)
        .put(`/api/usuarios/${IDS.medico}`)
        .set('Authorization', `Bearer ${admToken}`)
        .send({ rut: '12.345.678-0' });
      expect(badRutUser.statusCode).toBe(400);

      // 2. updateUser con contraseña débil -> 400
      mockAuth(ADMIN);
      db.getClient.mockResolvedValueOnce({
        query: jest
          .fn()
          .mockResolvedValueOnce({})
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: IDS.medico, rol_id: 2, rol_actual: 'medico', rut: '14.876.543-K', password_hash: 'h', activo: true }],
          })
          .mockResolvedValueOnce({}),
        release: jest.fn(),
      });
      const weakPassUser = await request(app)
        .put(`/api/usuarios/${IDS.medico}`)
        .set('Authorization', `Bearer ${admToken}`)
        .send({ contrasena: '123', rut: '' });
      expect(weakPassUser.statusCode).toBe(400);

      // 3. updateUser con nueva contraseña válida y RUT válido -> 200
      mockAuth(ADMIN);
      db.getClient.mockResolvedValueOnce({
        query: jest
          .fn()
          .mockResolvedValueOnce({})
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: IDS.medico, rol_id: 2, rol_actual: 'medico', nombre_completo: 'Dr', correo: 'd@c.cl', rut: null, password_hash: 'h', activo: true }],
          })
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: IDS.medico, nombre_usuario: 'dr.araya', activo: true }] })
          .mockResolvedValueOnce({}),
        release: jest.fn(),
      });
      db.query.mockResolvedValueOnce({ rowCount: 1, rows: [] });
      const okPassUser = await request(app)
        .put(`/api/usuarios/${IDS.medico}`)
        .set('Authorization', `Bearer ${admToken}`)
        .send({ contrasena: 'NuevaClaveSegura#2026', rut: '14.876.543-K', activo: true });
      expect(okPassUser.statusCode).toBe(200);

      // 4. updatePatient con RUT inválido -> 400 y con actualización de correo/RUT válido -> 200
      mockAuth(MEDICO);
      db.query.mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: IDS.paciente, rut: '7.654.321-6', nombres: 'Rosa', apellidos: 'Soto' }],
      });
      const badPatRut = await request(app)
        .put(`/api/pacientes/${IDS.paciente}`)
        .set('Authorization', `Bearer ${medToken}`)
        .send({ rut: '11.111.111-0' });
      expect(badPatRut.statusCode).toBe(400);

      mockAuth(MEDICO);
      db.query
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: IDS.paciente, rut: '7.654.321-6', nombres: 'Rosa', apellidos: 'Soto', correo: 'a@b.cl' }],
        })
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: IDS.paciente, rut: '8.112.445-0', nombres: 'Rosa', apellidos: 'Soto', correo: null }],
        })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] });
      const okPatUpd = await request(app)
        .put(`/api/pacientes/${IDS.paciente}`)
        .set('Authorization', `Bearer ${medToken}`)
        .send({
          rut: '8.112.445-0',
          correo: '',
          telefono: '+56911112222',
          direccion: 'Nueva 123',
          antecedentes: 'Sin cambios',
        });
      expect(okPatUpd.statusCode).toBe(200);

      // 5. register vinculando ficha de paciente ya existente por RUT
      const linkClient = {
        query: jest
          .fn()
          .mockResolvedValueOnce({}) // BEGIN
          .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // dup
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 3, nombre: 'paciente' }] })
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] })
          .mockResolvedValueOnce({
            rowCount: 1,
            rows: [{ id: IDS.pacienteUser, nombre_usuario: 'rosa.vinc', correo: 'r@c.cl', nombre_completo: 'Rosa', rut: '7.654.321-6' }],
          })
          .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // empresa
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: IDS.paciente }] }) // existingPatient FOUND!
          .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // UPDATE pacientes SET usuario_id
          .mockResolvedValueOnce({}), // COMMIT
        release: jest.fn(),
      };
      db.getClient.mockResolvedValueOnce(linkClient);
      db.query
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // refresh_tokens
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: IDS.pacienteUser, nombre_usuario: 'rosa.vinc', rol: 'paciente', activo: true }] })
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1, nombre: 'Centro' }] })
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: IDS.paciente }] })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] });
      const regLink = await request(app).post('/api/auth/register').send({
        nombre_usuario: 'rosa.vinc',
        correo: 'r@c.cl',
        nombre_completo: 'Rosa',
        rut: '7.654.321-6',
        contrasena: 'ClavePaciente#2026',
        consentimiento_datos: true,
      });
      expect(regLink.statusCode).toBe(201);
    });
  });
});

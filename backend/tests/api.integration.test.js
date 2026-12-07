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
const { hashPassword } = require('../src/utils/password');
const { encryptText } = require('../src/utils/crypto');

const makeJwt = (payload) =>
  jwt.sign(
    {
      sub: payload.id,
      username: payload.nombre_usuario,
      rol: payload.rol,
      jti: payload.jti || 'test-jti-123',
    },
    config.jwtSecret,
    { expiresIn: '15m' }
  );

const mockAuthenticatedUser = (user) => {
  db.query
    .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // revoked_tokens
    .mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: user.id,
          nombre_usuario: user.nombre_usuario,
          correo: user.correo || `${user.nombre_usuario}@cuidarte.cl`,
          nombre_completo: user.nombre_completo || user.nombre_usuario,
          activo: true,
          rol: user.rol,
        },
      ],
    })
    .mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 1, nombre: 'Centro Médico Cuidarte+ Providencia' }],
    });
};

describe('Pruebas de Integración API RESTful Cuidarte+ (RF-1 a RF-5 / NFR-SEG)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('CP-01 | GET /api/health responde 200 y cabeceras de seguridad Helmet (NFR-SEG-5)', async () => {
    db.checkConnection.mockResolvedValueOnce({ server_time: '2026-06-25T12:00:00Z' });

    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  test('CP-02 | GET /api/docs.json expone la especificación OpenAPI/Swagger completa (Sec. 3.1.2)', async () => {
    const res = await request(app).get('/api/docs.json');
    expect(res.statusCode).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/auth/login']).toBeDefined();
    expect(res.body.paths['/pacientes']).toBeDefined();
    expect(res.body.paths['/examenes']).toBeDefined();
    expect(res.body.paths['/auditoria']).toBeDefined();
  });

  test('CP-03 | RF-1.1: POST /api/auth/login autentica correctamente y emite JWT + refreshToken', async () => {
    const passwordHash = await hashPassword('AdminCuidarte#2026');

    db.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            nombre_usuario: 'admin',
            correo: 'admin@cuidarte.cl',
            nombre_completo: 'Sebastián Rojas',
            password_hash: passwordHash,
            rol: 'administrador',
            activo: true,
            intentos_fallidos: 0,
            bloqueado_hasta: null,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // UPDATE ultimo_acceso
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // INSERT refresh_tokens
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            nombre_usuario: 'admin',
            correo: 'admin@cuidarte.cl',
            nombre_completo: 'Sebastián Rojas',
            rol: 'administrador',
            activo: true,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1, nombre: 'Centro Cuidarte+' }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // INSERT auditoria

    const res = await request(app)
      .post('/api/auth/login')
      .send({ nombre_usuario: 'admin', contrasena: 'AdminCuidarte#2026' });

    expect(res.statusCode).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.user.rol).toBe('administrador');
  });

  test('CP-04 | RF-1.1 / NFR-SEG-5: Bloqueo temporal de cuenta al superar 5 intentos fallidos', async () => {
    const passwordHash = await hashPassword('AdminCuidarte#2026');

    db.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            nombre_usuario: 'admin',
            password_hash: passwordHash,
            rol: 'administrador',
            activo: true,
            intentos_fallidos: 4,
            bloqueado_hasta: null,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // UPDATE bloqueado_hasta
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // INSERT auditoria ALERT

    const res = await request(app)
      .post('/api/auth/login')
      .send({ nombre_usuario: 'admin', contrasena: 'ClaveIncorrecta#999' });

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toContain('bloqueada');
  });

  test('CP-05 | RF-1.2: POST /api/auth/logout revoca el JTI del access token y los refresh tokens', async () => {
    const admin = {
      id: '11111111-1111-4111-8111-111111111111',
      nombre_usuario: 'admin',
      rol: 'administrador',
      jti: 'jti-logout-001',
    };
    const token = makeJwt(admin);
    mockAuthenticatedUser(admin);
    db.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // INSERT revoked_tokens
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // UPDATE refresh_tokens
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // INSERT auditoria LOGOUT

    const res = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toContain('revocados');
  });

  test('CP-06 | RF-1.2: Rechaza un JWT revocado después de logout', async () => {
    const token = makeJwt({
      id: '11111111-1111-4111-8111-111111111111',
      nombre_usuario: 'admin',
      rol: 'administrador',
      jti: 'revoked-jti-001',
    });

    db.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ '?column?': 1 }] });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(401);
    expect(res.body.error).toBe('Sesión revocada');
  });

  test('CP-07 | RF-2.1: Rechaza registro rápido con contraseña que incumple política de 12+ caracteres', async () => {
    const mockClient = { query: jest.fn(), release: jest.fn() };
    db.getClient.mockResolvedValueOnce(mockClient);

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        nombre_usuario: 'nuevo.paciente',
        correo: 'nuevo@cuidarte.cl',
        contrasena: 'debil',
        consentimiento_datos: true,
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Contraseña insegura');
  });

  test('CP-08 | NFR-SEG-4 / RB-1: Paciente recibe 403 y genera alerta en auditoría al acceder a /api/auditoria', async () => {
    const patient = {
      id: '33333333-3333-4333-8333-333333333333',
      nombre_usuario: 'rosa.soto',
      rol: 'paciente',
    };
    const patientToken = makeJwt(patient);
    mockAuthenticatedUser(patient);
    db.query.mockResolvedValueOnce({ rowCount: 1, rows: [] }); // INSERT auditoria ALERT

    const res = await request(app)
      .get('/api/auditoria')
      .set('Authorization', `Bearer ${patientToken}`);

    expect(res.statusCode).toBe(403);
    expect(res.body.error).toBe('Acceso denegado');
    const auditCall = db.query.mock.calls.find(([sql]) =>
      String(sql).includes('INSERT INTO auditoria')
    );
    expect(auditCall).toBeDefined();
    expect(auditCall[1]).toContain('ACCESO_DENEGADO');
    expect(auditCall[1]).toContain('ALERT');
  });

  test('CP-09 | RB-1: Paciente no puede crear exámenes médicos (403 Prohibido)', async () => {
    const patient = {
      id: '33333333-3333-4333-8333-333333333333',
      nombre_usuario: 'rosa.soto',
      rol: 'paciente',
    };
    const token = makeJwt(patient);
    mockAuthenticatedUser(patient);
    db.query.mockResolvedValueOnce({ rowCount: 1, rows: [] }); // INSERT auditoria ALERT

    const res = await request(app)
      .post('/api/examenes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        paciente_id: '44444444-4444-4444-8444-444444444444',
        tipo_examen: 'Hemograma',
        fecha_examen: '2026-06-20',
      });

    expect(res.statusCode).toBe(403);
  });

  test('CP-10 | RF-2.2 / NFR-SEG-3: Médico busca pacientes y recibe campos sensibles descifrados', async () => {
    const medico = {
      id: '22222222-2222-4222-8222-222222222222',
      nombre_usuario: 'dr.araya',
      rol: 'medico',
    };
    const token = makeJwt(medico);
    mockAuthenticatedUser(medico);
    db.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: '44444444-4444-4444-8444-444444444444',
          rut: '7.654.321-6',
          nombres: 'Rosa Amelia',
          apellidos: 'Soto Contreras',
          fecha_nacimiento: '1954-08-15',
          correo: 'rosa.soto@cuidarte.cl',
          telefono_cifrado: encryptText('+56 9 8234 5510'),
          direccion_cifrada: encryptText('Av. Los Leones 1420'),
          antecedentes_cifrados: encryptText('Hipertensión controlada'),
          prevision: 'FONASA B',
          total_examenes: '2',
          activo: true,
        },
      ],
    });

    const res = await request(app)
      .get('/api/pacientes?q=Rosa')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.data[0].telefono).toBe('+56 9 8234 5510');
    expect(res.body.data[0].direccion).toBe('Av. Los Leones 1420');
  });

  test('CP-11 | NFR-SEG-5: Rechaza creación de paciente con RUT inválido (validación server-side)', async () => {
    const medico = {
      id: '22222222-2222-4222-8222-222222222222',
      nombre_usuario: 'dr.araya',
      rol: 'medico',
    };
    const medicoToken = makeJwt(medico);
    mockAuthenticatedUser(medico);

    const res = await request(app)
      .post('/api/pacientes')
      .set('Authorization', `Bearer ${medicoToken}`)
      .send({
        rut: '12.345.678-0',
        nombres: 'Pedro',
        apellidos: 'Gómez',
        fecha_nacimiento: '1960-05-10',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('RUT inválido');
  });

  test('CP-12 | RF-3.3: Médico ejecuta eliminación lógica de examen y registra evento WARN en auditoría', async () => {
    const medico = {
      id: '22222222-2222-4222-8222-222222222222',
      nombre_usuario: 'dr.araya',
      rol: 'medico',
    };
    const token = makeJwt(medico);
    mockAuthenticatedUser(medico);

    const mockClient = {
      query: jest
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [
            {
              id: '55555555-5555-4555-8555-555555555555',
              paciente_id: '44444444-4444-4444-8444-444444444444',
              tipo_examen: 'Perfil Lipídico',
            },
          ],
        }) // UPDATE examenes_medicos SET activo = FALSE
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // UPDATE documentos_medicos SET activo = FALSE
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn(),
    };
    db.getClient.mockResolvedValueOnce(mockClient);
    db.query.mockResolvedValueOnce({ rowCount: 1, rows: [] }); // INSERT auditoria

    const res = await request(app)
      .delete('/api/examenes/55555555-5555-4555-8555-555555555555')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toContain('lógicamente');
  });

  test('CP-13 | RF-4.2 / RB-1: Paciente no puede descargar documento perteneciente a otro paciente (IDOR bloqueado)', async () => {
    const patient = {
      id: '33333333-3333-4333-8333-333333333333',
      nombre_usuario: 'rosa.soto',
      rol: 'paciente',
    };
    const token = makeJwt(patient);
    mockAuthenticatedUser(patient);

    db.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: '66666666-6666-4666-8666-666666666666',
            examen_id: '55555555-5555-4555-8555-555555555555',
            paciente_usuario_id: '99999999-9999-4999-8999-999999999999', // Otro usuario
            nombre_original: 'HbA1c_Otro.pdf',
            nombre_storage: 'abc.enc',
            mime_type: 'application/pdf',
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // INSERT auditoria ALERT

    const res = await request(app)
      .get('/api/documentos/66666666-6666-4666-8666-666666666666/descargar')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(403);
    expect(res.body.error).toBe('Acceso denegado');
  });

  test('CP-14 | RF-5.1: Administrador consulta logs de auditoría y recibe métricas de seguridad', async () => {
    const admin = {
      id: '11111111-1111-4111-8111-111111111111',
      nombre_usuario: 'admin',
      rol: 'administrador',
    };
    const token = makeJwt(admin);
    mockAuthenticatedUser(admin);

    db.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ total: 12, alertas: 2, advertencias: 3 }],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 1,
            nombre_usuario: 'rosa.soto',
            rol: 'paciente',
            accion: 'ACCESO_DENEGADO',
            entidad: 'seguridad',
            nivel: 'ALERT',
            detalle: {},
            ip_origen: '127.0.0.1',
            creado_en: '2026-06-25T12:00:00Z',
          },
        ],
      });

    const res = await request(app)
      .get('/api/auditoria')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.summary.alertas).toBe(2);
    expect(res.body.data).toHaveLength(1);
  });

  test('CP-15 | CORS permite mismo origen detrás de proxy AWS y bloquea orígenes externos (403)', async () => {
    db.checkConnection.mockResolvedValueOnce({ server_time: '2026-06-25T12:00:00Z' });
    const sameOriginRes = await request(app)
      .get('/api/health')
      .set('Host', '54.123.45.67:8080')
      .set('Origin', 'http://54.123.45.67:8080');
    expect(sameOriginRes.statusCode).toBe(200);

    const foreignRes = await request(app)
      .get('/api/health')
      .set('Host', '54.123.45.67:8080')
      .set('Origin', 'https://malicious.example');
    expect(foreignRes.statusCode).toBe(403);
  });
});

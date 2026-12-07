const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jwt = require("jsonwebtoken");

// Mockear ../src/db antes de cargar authHelper para pruebas unitarias puras sin BD real
const dbPath = require.resolve(path.join(__dirname, "..", "src", "db.js"));
let mockQueryImpl = async () => ({ rows: [] });
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    pool: {
      query: (...args) => mockQueryImpl(...args),
    },
  },
};

const authHelper = require("../src/utils/authHelper");
const { normalizeRut } = require("../src/utils/rut");
const validate = require("../src/middleware/validate");
const { loginSchema, registerSchema } = require("../src/validations/auth");
const {
  pacienteSchema,
  updatePacienteSchema,
} = require("../src/validations/pacientes");
const {
  examenMedicoSchema,
  updateExamenMedicoSchema,
} = require("../src/validations/examenes");

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe("Utilidad RUT", () => {
  it("normaliza RUT removiendo puntos y tolera valores vacíos", () => {
    assert.equal(normalizeRut("12.345.678-9"), "12345678-9");
    assert.equal(normalizeRut("12345678-K"), "12345678-K");
    assert.equal(normalizeRut(""), "");
    assert.equal(normalizeRut(null), null);
  });
});

describe("Validaciones Yup (auth, pacientes, examenes)", () => {
  it("valida loginSchema correctamente", async () => {
    const ok = await loginSchema.validate({
      nombre_usuario: "admin",
      password: "Secret123",
    });
    assert.equal(ok.nombre_usuario, "admin");
    await assert.rejects(() =>
      loginSchema.validate({ nombre_usuario: "", password: "" })
    );
  });

  it("valida registerSchema y rechaza RUT inválido", async () => {
    const ok = await registerSchema.validate({
      nombre_usuario: "paciente1",
      correo: "paciente1@cuidarte.cl",
      password: "Clave1234",
      rut: "12.345.678-9",
    });
    assert.equal(ok.rut, "12.345.678-9");
    await assert.rejects(() =>
      registerSchema.validate({
        nombre_usuario: "pa",
        correo: "invalido",
        password: "123",
        rut: "INVALIDO",
      })
    );
  });

  it("valida pacienteSchema y updatePacienteSchema", async () => {
    const ok = await pacienteSchema.validate({
      rut: "12345678-9",
      primer_nombre: "Juan",
      apellido_paterno: "Pérez",
      fecha_nacimiento: "1985-03-15",
      sexo: "M",
      email: "juan@cuidarte.cl",
    });
    assert.equal(ok.email, "juan@cuidarte.cl");

    const upd = await updatePacienteSchema.validate({ telefono: "+56912345678" });
    assert.equal(upd.telefono, "+56912345678");
    await assert.rejects(() => updatePacienteSchema.validate({}));
  });

  it("valida examenMedicoSchema y updateExamenMedicoSchema", async () => {
    const ok = await examenMedicoSchema.validate({
      tipo_examen_medico_id: 1,
      paciente_id: 2,
      diagnosis: "Normal",
    });
    assert.equal(ok.paciente_id, 2);

    const upd = await updateExamenMedicoSchema.validate({
      observaciones: "Sin hallazgos",
    });
    assert.equal(upd.observaciones, "Sin hallazgos");
    await assert.rejects(() => updateExamenMedicoSchema.validate({}));
  });
});

describe("Middleware validate", () => {
  it("invoca next() si el payload cumple el esquema", async () => {
    const mw = validate(loginSchema);
    let called = false;
    const res = createMockRes();
    await mw(
      { body: { nombre_usuario: "admin", password: "123456" } },
      res,
      () => {
        called = true;
      }
    );
    assert.equal(called, true);
  });

  it("responde 400 con detalles ante ValidationError y 500 ante error inesperado", async () => {
    const mw = validate(loginSchema);
    const res400 = createMockRes();
    await mw({ body: {} }, res400, () => {});
    assert.equal(res400.statusCode, 400);
    assert.equal(res400.body.error, "Error de validación");

    const brokenMw = validate({
      validate: async () => {
        throw new Error("Falla inesperada");
      },
    });
    const res500 = createMockRes();
    await brokenMw({ body: {} }, res500, () => {});
    assert.equal(res500.statusCode, 500);
    assert.equal(res500.body.error, "Error en la validación");
  });
});

describe("authHelper (seguridad, RBAC, auditoría y helpers HTTP)", () => {
  beforeEach(() => {
    mockQueryImpl = async () => ({ rows: [] });
  });

  it("verifica tokens JWT válidos e inválidos con getUserFromAuthHeader", () => {
    const secret = authHelper.getJwtSecret();
    assert.ok(secret && secret.length >= 16);

    const token = jwt.sign({ usuarioId: 7, rolNombre: "admin" }, secret);
    const decoded = authHelper.getUserFromAuthHeader({
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(decoded.usuarioId, 7);

    assert.equal(authHelper.getUserFromAuthHeader({ headers: {} }), null);
    assert.equal(
      authHelper.getUserFromAuthHeader({
        headers: { authorization: "Bearer token-invalido" },
      }),
      null
    );
  });

  it("valida requireRole para 401, 403, 200 y error 500 de BD", async () => {
    const secret = authHelper.getJwtSecret();
    const token = jwt.sign({ usuarioId: 10 }, secret);
    const req = { headers: { authorization: `Bearer ${token}` } };

    const r401 = await authHelper.requireRole({ headers: {} }, ["admin"]);
    assert.equal(r401.status, 401);

    mockQueryImpl = async () => ({ rows: [{ nombre: "paciente" }] });
    const r403 = await authHelper.requireRole(req, ["admin"]);
    assert.equal(r403.status, 403);

    mockQueryImpl = async () => ({ rows: [{ nombre: "admin" }] });
    const rOk = await authHelper.requireRole(req, ["admin"]);
    assert.equal(rOk.authUser.usuarioId, 10);

    mockQueryImpl = async () => {
      throw new Error("DB caída");
    };
    const r500 = await authHelper.requireRole(req, ["admin"]);
    assert.equal(r500.status, 500);
  });

  it("valida authorizeClinicalAccess para médico, paciente dueño, paciente ajeno y sin perfil", async () => {
    const secret = authHelper.getJwtSecret();
    const token = jwt.sign({ usuarioId: 5 }, secret);
    const req = { headers: { authorization: `Bearer ${token}` } };

    const noAuth = await authHelper.authorizeClinicalAccess(
      { headers: {} },
      1,
      "Denegado"
    );
    assert.equal(noAuth.status, 401);

    mockQueryImpl = async () => ({ rows: [{ nombre: "invitado" }] });
    const noPerm = await authHelper.authorizeClinicalAccess(req, 1, "Denegado");
    assert.equal(noPerm.status, 403);

    mockQueryImpl = async () => ({ rows: [{ nombre: "medico" }] });
    const med = await authHelper.authorizeClinicalAccess(req, 99, "Denegado");
    assert.equal(med.isPaciente, false);

    let callCount = 0;
    mockQueryImpl = async () => {
      callCount += 1;
      return callCount === 1
        ? { rows: [{ nombre: "paciente" }] }
        : { rows: [] };
    };
    const noProfile = await authHelper.authorizeClinicalAccess(req, 1, "Denegado");
    assert.equal(noProfile.status, 404);

    callCount = 0;
    mockQueryImpl = async () => {
      callCount += 1;
      return callCount === 1
        ? { rows: [{ nombre: "paciente" }] }
        : { rows: [{ id: 42 }] };
    };
    const denied = await authHelper.authorizeClinicalAccess(req, 99, "Solo propios");
    assert.equal(denied.status, 403);
    assert.equal(denied.glosa, "Solo propios");

    callCount = 0;
    const allowed = await authHelper.authorizeClinicalAccess(req, 42, "Solo propios");
    assert.equal(allowed.isPaciente, true);
    assert.equal(allowed.ownPacienteId, 42);
  });

  it("construye updates dinámicos, registra auditoría y maneja respuestas HTTP", async () => {
    const built = authHelper.buildDynamicUpdate(
      { rut: "12.345.678-9", email: "a@b.cl", ignored: "x" },
      ["rut", "email", "telefono"],
      { rut: normalizeRut }
    );
    assert.deepEqual(built.updateFields, ["rut=$1", "email=$2"]);
    assert.deepEqual(built.updateValues, ["12345678-9", "a@b.cl"]);
    assert.equal(built.nextParamIndex, 3);

    let auditArgs = null;
    mockQueryImpl = async (_sql, params) => {
      auditArgs = params;
      return { rows: [] };
    };
    await authHelper.recordAudit(3, "TEST_ACCION");
    assert.deepEqual(auditArgs, [3, "TEST_ACCION"]);

    const resAuth = createMockRes();
    authHelper.sendAuthError(resAuth, { status: 403, error: "No autorizado" });
    assert.equal(resAuth.statusCode, 403);

    const resErr = createMockRes();
    authHelper.sendServerError(resErr, new Error("Boom"), "Error interno");
    assert.equal(resErr.statusCode, 500);
    assert.equal(resErr.body.error, "Error interno");
  });

  it("createAdminDeleteHandler valida allowlist, permisos, 404, eliminación y errores", async () => {
    assert.throws(() =>
      authHelper.createAdminDeleteHandler({
        table: "tabla_invalida",
        auditPrefix: "X",
        entityLabel: "x",
        errorTitle: "err",
      })
    );

    const handler = authHelper.createAdminDeleteHandler({
      table: "pacientes",
      auditPrefix: "PACIENTES_ELIMINAR",
      entityLabel: "paciente",
      errorTitle: "Error al eliminar paciente",
    });

    const res401 = createMockRes();
    await handler({ headers: {}, params: { id: "1" } }, res401);
    assert.equal(res401.statusCode, 401);

    const secret = authHelper.getJwtSecret();
    const token = jwt.sign({ usuarioId: 1 }, secret);
    const req = { headers: { authorization: `Bearer ${token}` }, params: { id: "1" } };

    let step = 0;
    mockQueryImpl = async () => {
      step += 1;
      return step === 1 ? { rows: [{ nombre: "admin" }] } : { rows: [] };
    };
    const res404 = createMockRes();
    await handler(req, res404);
    assert.equal(res404.statusCode, 404);

    step = 0;
    mockQueryImpl = async () => {
      step += 1;
      if (step === 1) return { rows: [{ nombre: "admin" }] };
      if (step === 2) return { rows: [{ id: 1 }] };
      return { rows: [] };
    };
    const res200 = createMockRes();
    await handler(req, res200);
    assert.equal(res200.statusCode, 200);
    assert.deepEqual(res200.body, { deleted: true });

    step = 0;
    mockQueryImpl = async () => {
      step += 1;
      if (step === 1) return { rows: [{ nombre: "admin" }] };
      throw new Error("Delete fallo");
    };
    const res500 = createMockRes();
    await handler(req, res500);
    assert.equal(res500.statusCode, 500);
  });
});

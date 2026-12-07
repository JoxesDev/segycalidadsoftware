const yup = require("yup");
const { RUT_PATTERN } = require("./auth");

const RUT_MSG = "El RUT debe tener formato válido (ej: 12.345.678-9 o 12345678-9)";
const ESTADOS_CIVILES = ["soltero", "casado", "divorciado", "viudo", "union_libre"];
const GRUPOS_SANGUINEOS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const optionalStr = (max, msg) => yup.string().max(max, msg).optional();

const optionalFields = {
  apellido_materno: optionalStr(50, "El apellido materno no puede exceder 50 caracteres"),
  nacionalidad: optionalStr(50, "La nacionalidad no puede exceder 50 caracteres"),
  estado_civil: yup.string().oneOf(ESTADOS_CIVILES, "Estado civil inválido").optional(),
  telefono: optionalStr(20, "El teléfono no puede exceder 20 caracteres"),
  direccion: optionalStr(255, "La dirección no puede exceder 255 caracteres"),
  contacto_emergencia_nombre: optionalStr(100, "El nombre del contacto de emergencia no puede exceder 100 caracteres"),
  contacto_emergencia_telefono: optionalStr(20, "El teléfono del contacto de emergencia no puede exceder 20 caracteres"),
  contacto_emergencia_relacion: optionalStr(50, "La relación del contacto de emergencia no puede exceder 50 caracteres"),
  tipo_prevision: optionalStr(50, "El tipo de previsión no puede exceder 50 caracteres"),
  tiene_convenio: yup.boolean().optional(),
  grupo_sanguineo: yup.string().oneOf(GRUPOS_SANGUINEOS, "Grupo sanguíneo inválido").optional(),
  alergias: optionalStr(500, "Las alergias no pueden exceder 500 caracteres"),
  enfermedades_cronicas: optionalStr(500, "Las enfermedades crónicas no pueden exceder 500 caracteres"),
  discapacidades: optionalStr(500, "Las discapacidades no pueden exceder 500 caracteres"),
  observaciones_medicas_generales: optionalStr(1000, "Las observaciones médicas no pueden exceder 1000 caracteres"),
};

const coreFields = (required) => {
  const req = (schema, msg) => (required ? schema.required(msg) : schema.optional());
  return {
    rut: req(yup.string().matches(RUT_PATTERN, RUT_MSG), "El RUT es requerido"),
    primer_nombre: req(
      yup.string().min(2, "El primer nombre debe tener al menos 2 caracteres").max(50, "El primer nombre no puede exceder 50 caracteres"),
      "El primer nombre es requerido"
    ),
    apellido_paterno: req(
      yup.string().min(2, "El apellido paterno debe tener al menos 2 caracteres").max(50, "El apellido paterno no puede exceder 50 caracteres"),
      "El apellido paterno es requerido"
    ),
    fecha_nacimiento: req(
      yup.date().max(new Date(), "La fecha de nacimiento no puede ser futura"),
      "La fecha de nacimiento es requerida"
    ),
    sexo: req(yup.string().oneOf(["M", "F", "O"], "El sexo debe ser M, F u O"), "El sexo es requerido"),
    email: req(
      yup.string().email("El email debe tener un formato válido").max(255, "El email no puede exceder 255 caracteres"),
      "El email es requerido"
    ),
  };
};

const pacienteSchema = yup.object().shape({
  ...coreFields(true),
  ...optionalFields,
});

const updatePacienteSchema = yup
  .object()
  .shape({
    ...coreFields(false),
    ...optionalFields,
  })
  .test(
    "at-least-one-field",
    "Debe proporcionar al menos un campo para actualizar",
    (value) => Object.keys(value || {}).length > 0
  );

module.exports = {
  pacienteSchema,
  updatePacienteSchema,
};

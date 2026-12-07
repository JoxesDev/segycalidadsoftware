import * as yup from "yup";

const RUT_FORMAT_REGEX = /^(\d{1,2}(\.\d{3})*-[\dkK]|\d+-[\dkK])$/;

const optMax = (max, label) =>
  yup.string().max(max, `${label} no puede exceder ${max} caracteres`).optional();

export const pacienteSchema = yup.object().shape({
  rut: yup
    .string()
    .required("El RUT es requerido")
    .test(
      "rut-format",
      "El RUT debe tener formato válido (ej: 12.345.678-9 o 12345678-9)",
      (value) => !value || RUT_FORMAT_REGEX.test(value)
    ),
  primer_nombre: yup
    .string()
    .required("El primer nombre es requerido")
    .min(2, "El primer nombre debe tener al menos 2 caracteres")
    .max(50, "El primer nombre no puede exceder 50 caracteres"),
  apellido_paterno: yup
    .string()
    .required("El apellido paterno es requerido")
    .min(2, "El apellido paterno debe tener al menos 2 caracteres")
    .max(50, "El apellido paterno no puede exceder 50 caracteres"),
  apellido_materno: optMax(50, "El apellido materno"),
  fecha_nacimiento: yup
    .date()
    .required("La fecha de nacimiento es requerida")
    .max(new Date(), "La fecha de nacimiento no puede ser futura"),
  sexo: yup
    .string()
    .required("El sexo es requerido")
    .oneOf(["M", "F", "O"], "El sexo debe ser M, F u O"),
  nacionalidad: optMax(50, "La nacionalidad"),
  estado_civil: yup
    .string()
    .oneOf(
      ["soltero", "casado", "divorciado", "viudo", "union_libre"],
      "Estado civil inválido"
    )
    .optional(),
  email: yup
    .string()
    .required("El email es requerido")
    .email("El email debe tener un formato válido")
    .max(255, "El email no puede exceder 255 caracteres"),
  telefono: optMax(20, "El teléfono"),
  direccion: optMax(255, "La dirección"),
  contacto_emergencia_nombre: optMax(100, "El nombre del contacto de emergencia"),
  contacto_emergencia_telefono: optMax(20, "El teléfono del contacto de emergencia"),
  contacto_emergencia_relacion: optMax(50, "La relación del contacto de emergencia"),
  tipo_prevision: optMax(50, "El tipo de previsión"),
  tiene_convenio: yup.boolean().optional(),
  grupo_sanguineo: yup
    .string()
    .oneOf(
      ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
      "Grupo sanguíneo inválido"
    )
    .optional(),
  alergias: optMax(500, "Las alergias"),
  enfermedades_cronicas: optMax(500, "Las enfermedades crónicas"),
  discapacidades: optMax(500, "Las discapacidades"),
  observaciones_medicas_generales: optMax(1000, "Las observaciones médicas"),
});

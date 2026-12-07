export const EMPTY_PACIENTE_VALUES = {
  rut: "",
  primer_nombre: "",
  apellido_paterno: "",
  apellido_materno: "",
  fecha_nacimiento: "",
  sexo: "",
  nacionalidad: "",
  estado_civil: "",
  email: "",
  telefono: "",
  direccion: "",
  contacto_emergencia_nombre: "",
  contacto_emergencia_telefono: "",
  contacto_emergencia_relacion: "",
  tipo_prevision: "",
  tiene_convenio: false,
  grupo_sanguineo: "",
  alergias: "",
  enfermedades_cronicas: "",
  discapacidades: "",
  observaciones_medicas_generales: "",
};

/**
 * Normaliza un objeto paciente de la API para inicializar el formulario.
 */
export function buildPacienteFormValues(data = {}) {
  const result = { ...EMPTY_PACIENTE_VALUES };
  for (const key of Object.keys(EMPTY_PACIENTE_VALUES)) {
    if (key === "tiene_convenio") {
      result[key] = Boolean(data[key]);
    } else if (key === "fecha_nacimiento" && data[key]) {
      result[key] = String(data[key]).split("T")[0];
    } else if (data[key] != null) {
      result[key] = data[key];
    }
  }
  return result;
}

import {
  Stack,
  TextField,
  Typography,
  Divider,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Checkbox,
  FormControlLabel,
} from "@mui/material";
import { formatRut, RutFormat } from "@fdograph/rut-utilities";

const SEXO_OPTIONS = [
  { value: "M", label: "Masculino" },
  { value: "F", label: "Femenino" },
  { value: "O", label: "Otro" },
];

const ESTADO_CIVIL_OPTIONS = [
  { value: "soltero", label: "Soltero" },
  { value: "casado", label: "Casado" },
  { value: "divorciado", label: "Divorciado" },
  { value: "viudo", label: "Viudo" },
  { value: "union_libre", label: "Unión Libre" },
];

const GRUPOS_SANGUINEOS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const MEDICAL_TEXT_FIELDS = [
  { name: "alergias", label: "Alergias", rows: 2 },
  { name: "enfermedades_cronicas", label: "Enfermedades Crónicas", rows: 2 },
  { name: "discapacidades", label: "Discapacidades", rows: 2 },
  {
    name: "observaciones_medicas_generales",
    label: "Observaciones Médicas Generales",
    rows: 3,
  },
];

function FormikTextField({ formik, name, label, sx, ...rest }) {
  return (
    <TextField
      label={label}
      name={name}
      value={formik.values[name]}
      onChange={formik.handleChange}
      onBlur={formik.handleBlur}
      error={formik.touched[name] && Boolean(formik.errors[name])}
      helperText={formik.touched[name] && formik.errors[name]}
      sx={sx}
      {...rest}
    />
  );
}

/**
 * Secciones reutilizables del formulario de datos personales y clínicos del paciente.
 */
export default function PacienteFieldsSections({ formik }) {
  const flexField = { flex: 1, minWidth: 200 };

  return (
    <>
      <Stack spacing={2}>
        <Typography variant="h6" sx={{ fontWeight: 600, color: "primary.main" }}>
          1. Información Personal
        </Typography>
        <Stack direction="row" spacing={2} flexWrap="wrap">
          <TextField
            label="RUT"
            name="rut"
            value={formik.values.rut}
            onChange={formik.handleChange}
            onBlur={(e) => {
              const formatted = formatRut(e.target.value, RutFormat.DOTS_DASH);
              formik.setFieldValue("rut", formatted);
              formik.handleBlur(e);
            }}
            error={formik.touched.rut && Boolean(formik.errors.rut)}
            helperText={formik.touched.rut && formik.errors.rut}
            sx={flexField}
            required
          />
          <FormikTextField
            formik={formik}
            name="primer_nombre"
            label="Primer Nombre"
            sx={flexField}
            required
          />
          <FormikTextField
            formik={formik}
            name="apellido_paterno"
            label="Apellido Paterno"
            sx={flexField}
            required
          />
          <FormikTextField
            formik={formik}
            name="apellido_materno"
            label="Apellido Materno"
            sx={flexField}
          />
        </Stack>
        <Stack direction="row" spacing={2} flexWrap="wrap">
          <FormikTextField
            formik={formik}
            name="fecha_nacimiento"
            label="Fecha de Nacimiento"
            type="date"
            InputLabelProps={{ shrink: true }}
            sx={flexField}
            required
          />
          <FormControl sx={flexField}>
            <InputLabel>Sexo</InputLabel>
            <Select
              name="sexo"
              value={formik.values.sexo}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              label="Sexo"
              error={formik.touched.sexo && Boolean(formik.errors.sexo)}
            >
              {SEXO_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormikTextField
            formik={formik}
            name="nacionalidad"
            label="Nacionalidad"
            sx={flexField}
          />
          <FormControl sx={flexField}>
            <InputLabel>Estado Civil</InputLabel>
            <Select
              name="estado_civil"
              value={formik.values.estado_civil}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              label="Estado Civil"
            >
              {ESTADO_CIVIL_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Stack>

      <Divider />

      <Stack spacing={2}>
        <Typography variant="h6" sx={{ fontWeight: 600, color: "primary.main" }}>
          2. Información de Contacto
        </Typography>
        <Stack direction="row" spacing={2} flexWrap="wrap">
          <FormikTextField
            formik={formik}
            name="email"
            label="Email"
            type="email"
            sx={flexField}
            required
          />
          <FormikTextField
            formik={formik}
            name="telefono"
            label="Teléfono"
            sx={flexField}
          />
        </Stack>
        <FormikTextField
          formik={formik}
          name="direccion"
          label="Dirección"
          fullWidth
          multiline
          rows={2}
        />
        <Typography variant="subtitle2" sx={{ mt: 2, fontWeight: 600 }}>
          Contacto de Emergencia
        </Typography>
        <Stack direction="row" spacing={2} flexWrap="wrap">
          <FormikTextField
            formik={formik}
            name="contacto_emergencia_nombre"
            label="Nombre"
            sx={flexField}
          />
          <FormikTextField
            formik={formik}
            name="contacto_emergencia_telefono"
            label="Teléfono"
            sx={flexField}
          />
          <FormikTextField
            formik={formik}
            name="contacto_emergencia_relacion"
            label="Relación"
            sx={flexField}
          />
        </Stack>
      </Stack>

      <Divider />

      <Stack spacing={2}>
        <Typography variant="h6" sx={{ fontWeight: 600, color: "primary.main" }}>
          3. Previsión Social
        </Typography>
        <Stack direction="row" spacing={2} flexWrap="wrap">
          <FormikTextField
            formik={formik}
            name="tipo_prevision"
            label="Tipo de Previsión"
            sx={flexField}
          />
          <FormControlLabel
            control={
              <Checkbox
                name="tiene_convenio"
                checked={formik.values.tiene_convenio}
                onChange={formik.handleChange}
              />
            }
            label="Tiene Convenio"
          />
        </Stack>
      </Stack>

      <Divider />

      <Stack spacing={2}>
        <Typography variant="h6" sx={{ fontWeight: 600, color: "primary.main" }}>
          4. Información Médica
        </Typography>
        <Stack direction="row" spacing={2} flexWrap="wrap">
          <FormControl sx={flexField}>
            <InputLabel>Grupo Sanguíneo</InputLabel>
            <Select
              name="grupo_sanguineo"
              value={formik.values.grupo_sanguineo}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              label="Grupo Sanguíneo"
            >
              {GRUPOS_SANGUINEOS.map((grupo) => (
                <MenuItem key={grupo} value={grupo}>
                  {grupo}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
        {MEDICAL_TEXT_FIELDS.map((field) => (
          <FormikTextField
            key={field.name}
            formik={formik}
            name={field.name}
            label={field.label}
            fullWidth
            multiline
            rows={field.rows}
          />
        ))}
      </Stack>
    </>
  );
}

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import {
  Button,
  Card,
  CardContent,
  Divider,
  Stack,
  TextField,
  Typography,
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from "@mui/material";
import { toast } from "sonner";
import PageHeader from "../../components/PageHeader";
import PersonIcon from "@mui/icons-material/Person";
import EditIcon from "@mui/icons-material/Edit";
import LockIcon from "@mui/icons-material/Lock";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useFormik } from "formik";
import * as yup from "yup";
import {
  updateUsuarioSchema,
  updatePasswordSchema,
} from "../../validations/users";
import { pacienteSchema } from "../../validations/pacientes";
import { useAuth } from "../../hooks/useAuth";
import { formatRut, RutFormat } from "@fdograph/rut-utilities";
import { normalizeRut } from "../../lib/utils";
import {
  EMPTY_PACIENTE_VALUES,
  buildPacienteFormValues,
} from "../../lib/pacienteDefaults";
import PacienteFieldsSections from "../../components/PacienteFieldsSections";

const ADMIN_EDIT_USER_SCHEMA = yup.object().shape({
  nombre_usuario: yup
    .string()
    .required("El nombre de usuario es requerido")
    .min(3, "El nombre de usuario debe tener al menos 3 caracteres")
    .max(50, "El nombre de usuario no puede exceder 50 caracteres"),
  correo: yup
    .string()
    .required("El correo es requerido")
    .email("El correo debe tener un formato válido")
    .max(255, "El correo no puede exceder 255 caracteres"),
});

function getRoleHintText({ esUnicoAdministrador, esUsuarioActual, esAdmin }) {
  if (esUnicoAdministrador) {
    return "No se puede cambiar el rol del único administrador de la empresa";
  }
  if (esUsuarioActual) {
    return "No puedes cambiar tu propio rol";
  }
  if (!esAdmin) {
    return "Solo los administradores pueden cambiar roles";
  }
  return null;
}

function UsuarioInfoSection({
  usuarioFormik,
  roles,
  esPaciente,
  esAdmin,
  esUsuarioActual,
  esUnicoAdministrador,
  puedeEditarRol,
  puedeEditarNombreUsuario,
  loading,
  onCancel,
}) {
  const roleHint = getRoleHintText({
    esUnicoAdministrador,
    esUsuarioActual,
    esAdmin,
  });

  return (
    <Card sx={{ boxShadow: "0 4px 20px rgba(0,0,0,0.1)", borderRadius: 2 }}>
      <CardContent>
        <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
          <EditIcon color="primary" sx={{ fontSize: 28 }} />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Información del Usuario
          </Typography>
        </Stack>
        <Divider sx={{ mb: 3 }} />
        <Stack spacing={3}>
          <Stack direction="row" spacing={2} flexWrap="wrap">
            <TextField
              label="Nombre de usuario"
              name="nombre_usuario"
              value={usuarioFormik.values.nombre_usuario}
              onChange={usuarioFormik.handleChange}
              onBlur={usuarioFormik.handleBlur}
              error={
                usuarioFormik.touched.nombre_usuario &&
                Boolean(usuarioFormik.errors.nombre_usuario)
              }
              helperText={
                usuarioFormik.touched.nombre_usuario &&
                usuarioFormik.errors.nombre_usuario
              }
              inputProps={{ "data-testid": "input-usuario-nombre" }}
              sx={{ flex: 1, minWidth: 200 }}
              variant="outlined"
              fullWidth
              disabled={!puedeEditarNombreUsuario}
            />
            <TextField
              label="Correo electrónico"
              name="correo"
              type="email"
              value={usuarioFormik.values.correo}
              onChange={usuarioFormik.handleChange}
              onBlur={usuarioFormik.handleBlur}
              error={
                usuarioFormik.touched.correo &&
                Boolean(usuarioFormik.errors.correo)
              }
              helperText={
                usuarioFormik.touched.correo && usuarioFormik.errors.correo
              }
              inputProps={{ "data-testid": "input-usuario-correo" }}
              sx={{ flex: 1, minWidth: 200 }}
              variant="outlined"
              fullWidth
              required
            />
          </Stack>
          {!esPaciente && (
            <FormControl sx={{ minWidth: 200 }} fullWidth>
              <InputLabel>Rol</InputLabel>
              <Select
                name="rol_id"
                value={usuarioFormik.values.rol_id || ""}
                label="Rol"
                onChange={usuarioFormik.handleChange}
                onBlur={usuarioFormik.handleBlur}
                disabled={!puedeEditarRol}
                inputProps={{ "data-testid": "select-usuario-rol" }}
              >
                {roles.map((rol) => (
                  <MenuItem key={rol.id} value={rol.id}>
                    {rol.nombre}
                  </MenuItem>
                ))}
              </Select>
              {roleHint && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ mt: 0.5, ml: 1.75 }}
                >
                  {roleHint}
                </Typography>
              )}
            </FormControl>
          )}
          <Divider sx={{ my: 1 }} />
          <Stack direction="row" spacing={2} justifyContent="flex-end">
            <Button
              variant="outlined"
              data-testid="button-usuario-cancelar"
              onClick={onCancel}
              sx={{
                minWidth: 120,
                borderColor: "divider",
                "&:hover": {
                  borderColor: "primary.main",
                  backgroundColor: "rgba(25, 118, 210, 0.04)",
                },
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="contained"
              data-testid="button-usuario-actualizar"
              onClick={usuarioFormik.handleSubmit}
              disabled={loading || usuarioFormik.isSubmitting}
              startIcon={<EditIcon />}
              sx={{
                minWidth: 180,
                backgroundColor: "#3293BA",
                "&:hover": { backgroundColor: "#155a5b" },
              }}
            >
              Actualizar Información
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

function PasswordChangeSection({ passwordFormik, loading }) {
  return (
    <Card sx={{ boxShadow: "0 4px 20px rgba(0,0,0,0.1)", borderRadius: 2 }}>
      <CardContent>
        <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
          <LockIcon color="primary" sx={{ fontSize: 28 }} />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Cambiar Contraseña
          </Typography>
        </Stack>
        <Divider sx={{ mb: 3 }} />
        <Stack spacing={3}>
          <Stack direction="row" spacing={2} flexWrap="wrap">
            <TextField
              label="Nueva contraseña"
              name="contrasena_hash"
              type="password"
              value={passwordFormik.values.contrasena_hash}
              onChange={passwordFormik.handleChange}
              onBlur={passwordFormik.handleBlur}
              error={
                passwordFormik.touched.contrasena_hash &&
                Boolean(passwordFormik.errors.contrasena_hash)
              }
              helperText={
                passwordFormik.touched.contrasena_hash &&
                passwordFormik.errors.contrasena_hash
              }
              inputProps={{ "data-testid": "input-usuario-password" }}
              sx={{ flex: 1, minWidth: 200 }}
              variant="outlined"
              fullWidth
              required
            />
            <TextField
              label="Confirmar contraseña"
              name="confirmar_contrasena"
              type="password"
              value={passwordFormik.values.confirmar_contrasena}
              onChange={passwordFormik.handleChange}
              onBlur={passwordFormik.handleBlur}
              error={
                passwordFormik.touched.confirmar_contrasena &&
                Boolean(passwordFormik.errors.confirmar_contrasena)
              }
              helperText={
                passwordFormik.touched.confirmar_contrasena &&
                passwordFormik.errors.confirmar_contrasena
              }
              inputProps={{ "data-testid": "input-usuario-confirmar-password" }}
              sx={{ flex: 1, minWidth: 200 }}
              variant="outlined"
              fullWidth
              required
            />
          </Stack>
          <Divider sx={{ my: 1 }} />
          <Stack direction="row" spacing={2} justifyContent="flex-end">
            <Button
              variant="contained"
              data-testid="button-usuario-actualizar-password"
              onClick={passwordFormik.handleSubmit}
              disabled={loading || passwordFormik.isSubmitting}
              startIcon={<LockIcon />}
              sx={{
                minWidth: 180,
                backgroundColor: "#3293BA",
                "&:hover": { backgroundColor: "#155a5b" },
              }}
            >
              Actualizar Contraseña
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function UsuarioForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [roles, setRoles] = useState([]);
  const [esUnicoAdministrador, setEsUnicoAdministrador] = useState(false);
  const [pacienteId, setPacienteId] = useState(null);
  const [loadingPaciente, setLoadingPaciente] = useState(false);

  const esUsuarioActual =
    Boolean(user?.usuarioId) &&
    Boolean(id) &&
    Number(user.usuarioId) === Number(id);
  const esPaciente = user?.rolNombre === "paciente" && esUsuarioActual;
  const esAdmin =
    user?.rolNombre === "admin" || user?.rolNombre === "administrador";
  const puedeEditarRol = esAdmin && !esUsuarioActual && !esUnicoAdministrador;
  const puedeEditarNombreUsuario = esAdmin && !esUsuarioActual;

  const usuarioFormik = useFormik({
    initialValues: { nombre_usuario: "", correo: "", rol_id: "" },
    validationSchema: puedeEditarNombreUsuario
      ? ADMIN_EDIT_USER_SCHEMA
      : updateUsuarioSchema,
    enableReinitialize: true,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const updateData = { correo: values.correo };
        if (puedeEditarNombreUsuario && values.nombre_usuario) {
          updateData.nombre_usuario = values.nombre_usuario;
        }
        if (puedeEditarRol && values.rol_id) {
          updateData.rol_id = Number(values.rol_id);
        }
        await api.put(`/usuarios/${id}`, updateData);
        toast.success("Información del usuario actualizada");
      } catch {
        // El error ya se maneja en el interceptor
      } finally {
        setLoading(false);
      }
    },
  });

  const passwordFormik = useFormik({
    initialValues: { contrasena_hash: "", confirmar_contrasena: "" },
    validationSchema: updatePasswordSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        await api.put(`/usuarios/${id}`, {
          contrasena_hash: values.contrasena_hash,
        });
        toast.success("Contraseña actualizada");
        passwordFormik.resetForm();
      } catch {
        // El error ya se maneja en el interceptor
      } finally {
        setLoading(false);
      }
    },
  });

  const pacienteFormik = useFormik({
    initialValues: EMPTY_PACIENTE_VALUES,
    validationSchema: pacienteSchema,
    enableReinitialize: true,
    onSubmit: async (values) => {
      if (!pacienteId) return;
      setLoading(true);
      try {
        await api.put(`/pacientes/${pacienteId}`, {
          ...values,
          rut: normalizeRut(values.rut),
        });
        toast.success("Información del paciente actualizada");
      } catch {
        // El error ya se maneja en el interceptor
      } finally {
        setLoading(false);
      }
    },
  });

  const loadPacienteProfile = async (targetPacienteId) => {
    setLoadingPaciente(true);
    try {
      const { data: pacienteData } = await api.get(
        `/pacientes/${targetPacienteId}`
      );
      setPacienteId(pacienteData.id);
      const formattedRut = pacienteData.rut
        ? formatRut(pacienteData.rut, RutFormat.DOTS_DASH)
        : "";
      pacienteFormik.setValues(
        buildPacienteFormValues({ ...pacienteData, rut: formattedRut })
      );
    } catch (error) {
      console.error("Error al cargar datos del paciente:", error);
    } finally {
      setLoadingPaciente(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    const loadUserForm = async () => {
      try {
        const [rolesResponse, userResponse] = await Promise.all([
          api.get("/roles"),
          api.get(`/usuarios/${id}`),
        ]);
        setRoles(rolesResponse.data || []);
        const data = userResponse.data;
        setEsUnicoAdministrador(Boolean(data.es_unico_administrador));
        usuarioFormik.setValues({
          nombre_usuario: data.nombre_usuario || "",
          correo: data.correo || "",
          rol_id: data.rol_id || "",
        });
        if (esPaciente && user?.pacienteId) {
          await loadPacienteProfile(user.pacienteId);
        }
      } catch {
        toast.error("Error al cargar usuario");
      }
    };
    loadUserForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, esPaciente, user?.pacienteId]);

  const backTarget = esPaciente ? "/home" : "/usuarios";

  return (
    <Stack spacing={3}>
      <PageHeader
        title={esPaciente ? "Editar Mi Cuenta" : "Editar Usuario"}
        actions={
          <Button
            variant="outlined"
            startIcon={<ArrowBackIcon />}
            data-testid="button-usuario-volver"
            onClick={() => navigate(backTarget)}
            sx={{
              borderColor: "divider",
              "&:hover": {
                borderColor: "primary.main",
                backgroundColor: "rgba(25, 118, 210, 0.04)",
              },
            }}
          >
            Volver
          </Button>
        }
      />

      <Card
        sx={{
          background: "#3293BA",
          color: "white",
          boxShadow: "0 10px 30px rgba(27, 117, 118, 0.3)",
        }}
      >
        <CardContent>
          <Stack direction="row" spacing={2} alignItems="center">
            <PersonIcon sx={{ fontSize: 48, opacity: 0.9 }} />
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 600, mb: 0.5 }}>
                {esPaciente ? "Editar Mi Cuenta" : "Editar Información del Usuario"}
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.9 }}>
                {esPaciente
                  ? "Actualiza tu información personal, datos médicos y contraseña."
                  : "Actualiza los datos del usuario y cambia su contraseña en el sistema."}
              </Typography>
            </Box>
          </Stack>
        </CardContent>
      </Card>

      <UsuarioInfoSection
        usuarioFormik={usuarioFormik}
        roles={roles}
        esPaciente={esPaciente}
        esAdmin={esAdmin}
        esUsuarioActual={esUsuarioActual}
        esUnicoAdministrador={esUnicoAdministrador}
        puedeEditarRol={puedeEditarRol}
        puedeEditarNombreUsuario={puedeEditarNombreUsuario}
        loading={loading}
        onCancel={() => navigate(backTarget)}
      />

      {esPaciente && pacienteId && !loadingPaciente && (
        <Card sx={{ boxShadow: "0 4px 20px rgba(0,0,0,0.1)", borderRadius: 2 }}>
          <CardContent>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
              <PersonIcon color="primary" sx={{ fontSize: 28 }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Información Personal del Paciente
              </Typography>
            </Stack>
            <Divider sx={{ mb: 3 }} />
            <form onSubmit={pacienteFormik.handleSubmit}>
              <Stack spacing={4}>
                <PacienteFieldsSections formik={pacienteFormik} />
                <Divider sx={{ my: 1 }} />
                <Stack direction="row" spacing={2} justifyContent="flex-end">
                  <Button
                    variant="contained"
                    onClick={pacienteFormik.handleSubmit}
                    disabled={loading || pacienteFormik.isSubmitting}
                    startIcon={<EditIcon />}
                    sx={{
                      minWidth: 180,
                      backgroundColor: "#3293BA",
                      "&:hover": { backgroundColor: "#155a5b" },
                    }}
                  >
                    Actualizar Información del Paciente
                  </Button>
                </Stack>
              </Stack>
            </form>
          </CardContent>
        </Card>
      )}

      <PasswordChangeSection
        passwordFormik={passwordFormik}
        loading={loading}
      />
    </Stack>
  );
}

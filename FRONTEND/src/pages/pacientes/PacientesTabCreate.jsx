import { useState } from "react";
import {
  Button,
  CardContent,
  Stack,
  Typography,
  Divider,
  Card,
} from "@mui/material";
import PersonIcon from "@mui/icons-material/Person";
import { api } from "../../lib/api";
import { toast } from "sonner";
import { useFormik } from "formik";
import { pacienteSchema } from "../../validations/pacientes";
import { normalizeRut } from "../../lib/utils";
import { EMPTY_PACIENTE_VALUES } from "../../lib/pacienteDefaults";
import { useNavigate } from "react-router-dom";
import PacienteFieldsSections from "../../components/PacienteFieldsSections";

function getPacienteSubmitLabel(loading, pacienteId) {
  if (loading) {
    return pacienteId ? "Actualizando..." : "Registrando...";
  }
  return pacienteId ? "Actualizar Paciente" : "Registrar Paciente";
}

export default function PacientesTabCreate({
  onSuccess,
  initialValues: propInitialValues,
  pacienteId,
  onCancel,
}) {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const formik = useFormik({
    initialValues: propInitialValues || EMPTY_PACIENTE_VALUES,
    validationSchema: pacienteSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const normalizedValues = {
          ...values,
          rut: normalizeRut(values.rut),
        };
        if (pacienteId) {
          await api.put(`/pacientes/${pacienteId}`, normalizedValues);
          toast.success("Paciente actualizado exitosamente");
        } else {
          await api.post("/pacientes", normalizedValues);
          toast.success("Paciente registrado exitosamente");
          formik.resetForm();
        }
        onSuccess();
      } catch {
        // El error ya se maneja en el interceptor
      } finally {
        setLoading(false);
      }
    },
  });

  const handleCancelClick = onCancel || (() => navigate("/pacientes"));

  return (
    <Stack spacing={3}>
      <Card sx={{ boxShadow: "0 2px 0px rgba(0,0,0,0.1)" }}>
        <CardContent className="!p-6">
          <div className="py-2">
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {pacienteId ? "Editar paciente" : "Registrar nuevo paciente"}
            </Typography>
            <Typography variant="body" color="text.secondary">
              {pacienteId
                ? "Modifica los datos del paciente en el sistema."
                : "Ingresa los datos del paciente para registrarlo en el sistema."}
            </Typography>
          </div>
          <Divider sx={{ mb: 3, mt: 2 }} />
          <form onSubmit={formik.handleSubmit}>
            <Stack spacing={4}>
              <PacienteFieldsSections formik={formik} />
              <Divider />
              <Stack direction="row" spacing={2} justifyContent="flex-end">
                <Button
                  variant="outlined"
                  onClick={handleCancelClick}
                  disabled={loading}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant="contained"
                  startIcon={<PersonIcon />}
                  disabled={loading}
                >
                  {getPacienteSubmitLabel(loading, pacienteId)}
                </Button>
              </Stack>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Stack>
  );
}

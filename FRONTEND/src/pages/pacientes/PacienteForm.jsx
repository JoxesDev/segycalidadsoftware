import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { toast } from "sonner";
import PacientesTabCreate from "./PacientesTabCreate";
import { buildPacienteFormValues } from "../../lib/pacienteDefaults";

export default function PacienteForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [initialValues, setInitialValues] = useState(null);

  useEffect(() => {
    if (!id) return;
    const loadPaciente = async () => {
      try {
        const { data } = await api.get(`/pacientes/${id}`);
        setInitialValues(buildPacienteFormValues(data));
      } catch {
        toast.error("Error al cargar paciente");
        navigate("/pacientes");
      }
    };
    loadPaciente();
  }, [id, navigate]);

  if (id && !initialValues) {
    return <div>Cargando...</div>;
  }

  return (
    <PacientesTabCreate
      initialValues={initialValues}
      pacienteId={id}
      onSuccess={() => navigate("/pacientes")}
    />
  );
}

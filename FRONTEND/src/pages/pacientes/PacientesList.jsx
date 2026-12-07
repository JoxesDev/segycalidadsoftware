import { useState, useEffect, useCallback } from "react";
import { api } from "../../lib/api";
import {
  Card,
  Box,
  Typography,
  Stack,
  CircularProgress,
  TextField,
  Button,
  Divider,
  Alert,
  Tabs,
  Tab,
} from "@mui/material";
import PeopleIcon from "@mui/icons-material/People";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import EditIcon from "@mui/icons-material/Edit";
import ListIcon from "@mui/icons-material/List";
import { useAuth } from "../../hooks/useAuth";
import { toast } from "sonner";
import PacientesTabCreate from "./PacientesTabCreate";
import PacientesTabList from "./PacientesTabList";
import { formatRut, RutFormat } from "@fdograph/rut-utilities";
import { normalizeRut } from "../../lib/utils";
import { buildPacienteFormValues } from "../../lib/pacienteDefaults";
import ExamenesTabList from "../examenes/ExamenesTabList";
import ExamenForm from "../examenes/ExamenForm";

function PacienteInfoCard({ paciente, onEdit, onClear }) {
  const fullName = `${paciente.primer_nombre} ${paciente.apellido_paterno} ${
    paciente.apellido_materno || ""
  }`.trim();

  return (
    <Card sx={{ boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
      <Box sx={{ p: 3 }}>
        <Stack
          direction="row"
          spacing={2}
          justifyContent="space-between"
          alignItems="flex-start"
        >
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
              Información del Paciente
            </Typography>
            <Stack spacing={1.5}>
              <Typography variant="body1">
                <strong>Nombre:</strong> {fullName}
              </Typography>
              <Typography variant="body1">
                <strong>RUT:</strong> {paciente.rut}
              </Typography>
              <Typography variant="body1">
                <strong>Email:</strong> {paciente.email || "-"}
              </Typography>
              <Typography variant="body1">
                <strong>Teléfono:</strong> {paciente.telefono || "-"}
              </Typography>
              {paciente.fecha_nacimiento && (
                <Typography variant="body1">
                  <strong>Fecha de Nacimiento:</strong>{" "}
                  {new Date(paciente.fecha_nacimiento).toLocaleDateString(
                    "es-CL"
                  )}
                </Typography>
              )}
            </Stack>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" onClick={onClear}>
              Ver Listado
            </Button>
            <Button variant="outlined" startIcon={<EditIcon />} onClick={onEdit}>
              Editar Paciente
            </Button>
          </Stack>
        </Stack>
      </Box>
    </Card>
  );
}

function PacienteExamenesCard({
  role,
  tabExamenes,
  onTabChange,
  examenesPaciente,
  onLoadExamenes,
  onExamenEdit,
  onExamenCreateSuccess,
  editandoExamenId,
  pacienteId,
}) {
  return (
    <Card sx={{ boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
      <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
        <Tabs value={tabExamenes} onChange={onTabChange}>
          <Tab
            label="Listar Exámenes"
            icon={<ListIcon />}
            iconPosition="start"
            className="!min-h-[auto] !h-auto !pt-4"
          />
          {(role === "medico" || role === "admin") && (
            <Tab
              label="Nuevo Examen"
              icon={<AddIcon />}
              iconPosition="start"
              className="!min-h-[auto] !h-auto !pt-4"
            />
          )}
        </Tabs>
      </Box>

      {tabExamenes === 0 && (
        <Box sx={{ p: 3 }}>
          <ExamenesTabList
            items={examenesPaciente}
            onLoad={onLoadExamenes}
            onEdit={onExamenEdit}
          />
        </Box>
      )}
      {tabExamenes === 1 && (
        <Box sx={{ p: 3 }}>
          <ExamenForm
            onSuccess={onExamenCreateSuccess}
            examenId={editandoExamenId}
            pacienteIdPreseleccionado={pacienteId}
          />
        </Box>
      )}
    </Card>
  );
}

function PacientesTableCard({
  pacientes,
  loadingList,
  onSelect,
  onDelete,
  canDelete,
}) {
  return (
    <Card sx={{ boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
      <Box sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
          Lista de Pacientes ({pacientes.length})
        </Typography>
        {loadingList ? (
          <Stack spacing={2} alignItems="center" sx={{ py: 4 }}>
            <CircularProgress />
            <Typography>Cargando pacientes...</Typography>
          </Stack>
        ) : (
          <PacientesTabList
            items={pacientes}
            onSelect={onSelect}
            onDelete={onDelete}
            canDelete={canDelete}
          />
        )}
      </Box>
    </Card>
  );
}

export default function PacientesList() {
  const [pacientes, setPacientes] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [searching, setSearching] = useState(false);
  const [pacienteEncontrado, setPacienteEncontrado] = useState(null);
  const [examenesPaciente, setExamenesPaciente] = useState([]);
  const [rutBuscado, setRutBuscado] = useState("");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [editandoPaciente, setEditandoPaciente] = useState(false);
  const [tabExamenes, setTabExamenes] = useState(0);
  const [editandoExamenId, setEditandoExamenId] = useState(null);
  const [busquedaRealizada, setBusquedaRealizada] = useState(false);
  const { role } = useAuth();

  const loadPacientes = useCallback(async () => {
    try {
      setLoadingList(true);
      const { data } = await api.get("/pacientes");
      setPacientes(data || []);
    } catch (error) {
      console.error("Error al cargar pacientes:", error);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadPacientes();
  }, [loadPacientes]);

  const fetchExamenesPaciente = async (pacienteId) => {
    try {
      const { data } = await api.get(`/examenes/paciente/${pacienteId}`);
      setExamenesPaciente(data || []);
    } catch (error) {
      console.error("Error al cargar exámenes:", error);
      setExamenesPaciente([]);
    }
  };

  const handleSelectPaciente = async (paciente) => {
    setPacienteEncontrado(paciente);
    setRutBuscado(paciente.rut ? formatRut(paciente.rut, RutFormat.DOTS_DASH) : "");
    setMostrarFormulario(false);
    setEditandoPaciente(false);
    setBusquedaRealizada(false);
    setTabExamenes(0);
    await fetchExamenesPaciente(paciente.id);
  };

  const handleDeletePaciente = async (id) => {
    try {
      await api.delete(`/pacientes/${id}`);
      toast.success("Paciente eliminado exitosamente");
      if (pacienteEncontrado?.id === id) {
        setPacienteEncontrado(null);
        setExamenesPaciente([]);
      }
      await loadPacientes();
    } catch {
      // El error ya se maneja en el interceptor
    }
  };

  const buscarPorRut = async () => {
    if (!rutBuscado.trim()) {
      toast.error("Por favor ingrese un RUT");
      return;
    }

    try {
      setSearching(true);
      setBusquedaRealizada(true);
      const rutNormalizado = normalizeRut(rutBuscado);
      const { data } = await api.get(`/pacientes/buscar/rut/${rutNormalizado}`);
      setPacienteEncontrado(data);
      setMostrarFormulario(false);
      await fetchExamenesPaciente(data.id);
    } catch (error) {
      if (error.response?.status === 404) {
        setPacienteEncontrado(null);
        setExamenesPaciente([]);
        setMostrarFormulario(false);
      } else {
        toast.error("Error al buscar paciente");
      }
    } finally {
      setSearching(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      buscarPorRut();
    }
  };

  const refreshOrResetAfterSave = async () => {
    setMostrarFormulario(false);
    setEditandoPaciente(false);
    await loadPacientes();
    if (rutBuscado) {
      await buscarPorRut();
    } else {
      setPacienteEncontrado(null);
      setExamenesPaciente([]);
    }
  };

  const handleCancelEdit = async () => {
    setEditandoPaciente(false);
    if (rutBuscado) {
      await buscarPorRut();
    }
  };

  const handleClearSelection = () => {
    setPacienteEncontrado(null);
    setExamenesPaciente([]);
    setRutBuscado("");
    setBusquedaRealizada(false);
    setTabExamenes(0);
  };

  const handleExamenEdit = (examenId) => {
    setEditandoExamenId(examenId);
    setTabExamenes(1);
  };

  const handleExamenCreateSuccess = async () => {
    setTabExamenes(0);
    setEditandoExamenId(null);
    if (pacienteEncontrado) {
      await fetchExamenesPaciente(pacienteEncontrado.id);
    }
  };

  const handleTabExamenesChange = (_, newValue) => {
    setTabExamenes(newValue);
    if (newValue === 0) {
      setEditandoExamenId(null);
    }
  };

  const loadExamenes = () => {
    if (pacienteEncontrado) {
      fetchExamenesPaciente(pacienteEncontrado.id);
    }
  };

  const showTable = !mostrarFormulario && !editandoPaciente && !pacienteEncontrado;

  return (
    <Stack spacing={3}>
      <div className="flex flex-row gap-4">
        <PeopleIcon className="text-primary" sx={{ fontSize: 40 }} />
        <div className="flex flex-col pt-1">
          <Typography variant="h5" color="primary">
            Gestión de Pacientes
          </Typography>
          <Typography variant="body" className="!pt-1 !mt-0 text-gray-800">
            Visualiza el listado de pacientes o busca por RUT para ver su
            información y exámenes médicos.
          </Typography>
        </div>
      </div>

      <Card sx={{ boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
        <Box sx={{ p: 3 }}>
          <Stack direction="row" spacing={2} alignItems="flex-start">
            <TextField
              label="Buscar por RUT"
              value={rutBuscado}
              onChange={(e) => {
                setRutBuscado(e.target.value);
                setBusquedaRealizada(false);
                setPacienteEncontrado(null);
                setExamenesPaciente([]);
              }}
              onBlur={(e) => {
                const formatted = formatRut(e.target.value, RutFormat.DOTS_DASH);
                setRutBuscado(formatted);
              }}
              onKeyPress={handleKeyPress}
              placeholder="Ej: 12.345.678-9"
              sx={{ flex: 1, maxWidth: 400 }}
              disabled={searching || editandoPaciente}
            />
            <Button
              variant="contained"
              startIcon={<SearchIcon />}
              onClick={buscarPorRut}
              disabled={searching || !rutBuscado.trim() || editandoPaciente}
            >
              {searching ? "Buscando..." : "Buscar"}
            </Button>
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={() => {
                setMostrarFormulario(true);
                setEditandoPaciente(false);
                setPacienteEncontrado(null);
                setRutBuscado("");
                setExamenesPaciente([]);
              }}
              disabled={searching || editandoPaciente}
            >
              Registrar Paciente
            </Button>
          </Stack>
        </Box>
      </Card>

      {searching && (
        <Stack spacing={2} alignItems="center" sx={{ py: 4 }}>
          <CircularProgress />
          <Typography>Buscando paciente...</Typography>
        </Stack>
      )}

      {!searching && pacienteEncontrado && !editandoPaciente && (
        <>
          <PacienteInfoCard
            paciente={pacienteEncontrado}
            onClear={handleClearSelection}
            onEdit={() => {
              setEditandoPaciente(true);
              setMostrarFormulario(false);
            }}
          />
          <PacienteExamenesCard
            role={role}
            tabExamenes={tabExamenes}
            onTabChange={handleTabExamenesChange}
            examenesPaciente={examenesPaciente}
            onLoadExamenes={loadExamenes}
            onExamenEdit={handleExamenEdit}
            onExamenCreateSuccess={handleExamenCreateSuccess}
            editandoExamenId={editandoExamenId}
            pacienteId={pacienteEncontrado.id}
          />
        </>
      )}

      {!searching && !pacienteEncontrado && rutBuscado && busquedaRealizada && (
        <Card sx={{ boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
          <Box sx={{ p: 3 }}>
            <Alert severity="warning" sx={{ mb: 2 }}>
              El paciente con RUT {rutBuscado} no se encuentra registrado en el
              sistema.
            </Alert>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setMostrarFormulario(true)}
            >
              Registrar Nuevo Paciente
            </Button>
          </Box>
        </Card>
      )}

      {showTable && (
        <PacientesTableCard
          pacientes={pacientes}
          loadingList={loadingList}
          onSelect={handleSelectPaciente}
          onDelete={handleDeletePaciente}
          canDelete={role === "admin"}
        />
      )}

      {mostrarFormulario && !editandoPaciente && (
        <Card sx={{ boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
          <Box sx={{ p: 3 }}>
            <Stack
              direction="row"
              spacing={2}
              justifyContent="space-between"
              alignItems="center"
              sx={{ mb: 2 }}
            >
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Registrar Nuevo Paciente
              </Typography>
              <Button
                variant="outlined"
                onClick={() => {
                  setMostrarFormulario(false);
                  setRutBuscado("");
                }}
              >
                Cancelar
              </Button>
            </Stack>
            <Divider sx={{ mb: 3 }} />
            <PacientesTabCreate
              onSuccess={refreshOrResetAfterSave}
              initialValues={buildPacienteFormValues({ rut: rutBuscado })}
            />
          </Box>
        </Card>
      )}

      {editandoPaciente && pacienteEncontrado && (
        <Card sx={{ boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
          <Box sx={{ p: 3 }}>
            <Stack
              direction="row"
              spacing={2}
              justifyContent="flex-end"
              alignItems="center"
              sx={{ mb: 2 }}
            >
              <Button variant="outlined" onClick={handleCancelEdit}>
                Cancelar
              </Button>
            </Stack>
            <Divider sx={{ mb: 3 }} />
            <PacientesTabCreate
              onSuccess={refreshOrResetAfterSave}
              onCancel={handleCancelEdit}
              pacienteId={pacienteEncontrado.id}
              initialValues={buildPacienteFormValues(pacienteEncontrado)}
            />
          </Box>
        </Card>
      )}
    </Stack>
  );
}

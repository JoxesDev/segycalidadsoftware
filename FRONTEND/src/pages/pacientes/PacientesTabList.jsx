import { useMemo, useState, useCallback } from "react";
import {
  IconButton,
  Stack,
  Typography,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import EmailIcon from "@mui/icons-material/Email";
import PhoneIcon from "@mui/icons-material/Phone";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useNavigate } from "react-router-dom";
import StyledDataTable from "../../components/StyledDataTable";

function formatFullName(paciente) {
  return `${paciente.primer_nombre || ""} ${
    paciente.apellido_paterno || ""
  } ${paciente.apellido_materno || ""}`.trim();
}

function PacienteNombreCell({ row }) {
  const initial = row.original.primer_nombre?.charAt(0)?.toUpperCase() || "P";

  return (
    <Stack direction="row" spacing={1.5} alignItems="center">
      <Avatar
        sx={{
          bgcolor: "primary.main",
          width: 32,
          height: 32,
          fontSize: "0.875rem",
          color: "white",
        }}
      >
        {initial}
      </Avatar>
      <Typography variant="body1" sx={{ fontWeight: 500, fontSize: "0.9rem" }}>
        {formatFullName(row.original)}
      </Typography>
    </Stack>
  );
}

function PacienteEmailCell({ row }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center">
      <EmailIcon sx={{ fontSize: 16, color: "text.secondary" }} />
      <Typography variant="body2">{row.original.email || "-"}</Typography>
    </Stack>
  );
}

function PacienteTelefonoCell({ row }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center">
      <PhoneIcon sx={{ fontSize: 16, color: "text.secondary" }} />
      <Typography variant="body2">{row.original.telefono || "-"}</Typography>
    </Stack>
  );
}

function PacienteFechaNacCell({ row }) {
  const fecha = row.original.fecha_nacimiento;
  return fecha ? new Date(fecha).toLocaleDateString("es-CL") : "-";
}

function PacienteAccionesCell({ row, table }) {
  const { navigate, onSelect, onDelete, canDelete } = table.options.meta || {};
  return (
    <Stack direction="row" spacing={1} justifyContent="flex-end">
      {onSelect && (
        <IconButton
          color="info"
          size="small"
          title="Ver ficha y exámenes"
          aria-label="Ver ficha y exámenes del paciente"
          onClick={() => onSelect(row.original)}
        >
          <VisibilityIcon fontSize="small" />
        </IconButton>
      )}
      <IconButton
        color="primary"
        size="small"
        title="Editar paciente"
        data-testid={`button-cliente-editar-${row.original.id}`}
        onClick={() => navigate(`/pacientes/${row.original.id}/editar`)}
        sx={{ "&:hover": { backgroundColor: "rgba(102, 126, 234, 0.1)" } }}
      >
        <EditIcon fontSize="small" />
      </IconButton>
      {canDelete && onDelete && (
        <IconButton
          color="error"
          size="small"
          title="Eliminar paciente"
          data-testid={`button-cliente-eliminar-${row.original.id}`}
          onClick={() => onDelete(row.original.id, formatFullName(row.original))}
          sx={{ "&:hover": { backgroundColor: "rgba(211, 47, 47, 0.1)" } }}
        >
          <DeleteIcon fontSize="small" />
        </IconButton>
      )}
    </Stack>
  );
}

export default function PacientesTabList({
  items,
  onSelect,
  onDelete,
  canDelete = false,
}) {
  const navigate = useNavigate();
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [pacienteToDelete, setPacienteToDelete] = useState(null);

  const handleDeleteClick = useCallback((id, nombrePaciente) => {
    setPacienteToDelete({ id, nombrePaciente });
    setOpenDeleteDialog(true);
  }, []);

  const handleDeleteConfirm = () => {
    if (pacienteToDelete && onDelete) {
      onDelete(pacienteToDelete.id);
      setOpenDeleteDialog(false);
      setPacienteToDelete(null);
    }
  };

  const handleDeleteCancel = () => {
    setOpenDeleteDialog(false);
    setPacienteToDelete(null);
  };

  const columns = useMemo(
    () => [
      {
        accessorKey: "primer_nombre",
        header: "Nombre Completo",
        size: 240,
        Cell: PacienteNombreCell,
      },
      {
        accessorKey: "rut",
        header: "RUT",
        size: 130,
      },
      {
        accessorKey: "email",
        header: "Email",
        size: 200,
        Cell: PacienteEmailCell,
      },
      {
        accessorKey: "telefono",
        header: "Teléfono",
        size: 140,
        Cell: PacienteTelefonoCell,
      },
      {
        accessorKey: "fecha_nacimiento",
        header: "Fecha de Nacimiento",
        size: 150,
        Cell: PacienteFechaNacCell,
      },
      {
        id: "acciones",
        header: "Acciones",
        size: 140,
        enableColumnFilter: false,
        enableSorting: false,
        enableColumnActions: false,
        Cell: PacienteAccionesCell,
      },
    ],
    []
  );

  return (
    <>
      <StyledDataTable
        columns={columns}
        data={items}
        enableTopToolbar
        enableGlobalFilter
        meta={{
          navigate,
          onSelect,
          onDelete: handleDeleteClick,
          canDelete,
        }}
        displayColumnDefOptions={{
          "mrt-row-actions": { size: 140 },
        }}
      />

      <Dialog open={openDeleteDialog} onClose={handleDeleteCancel}>
        <DialogTitle>Confirmar eliminación</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Estás seguro de que deseas eliminar al paciente{" "}
            <strong>{pacienteToDelete?.nombrePaciente}</strong>? Esta acción no
            se puede deshacer.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleDeleteCancel}>Cancelar</Button>
          <Button
            onClick={handleDeleteConfirm}
            color="error"
            variant="contained"
          >
            Eliminar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

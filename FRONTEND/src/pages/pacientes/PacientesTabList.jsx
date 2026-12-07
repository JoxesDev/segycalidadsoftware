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
import { useNavigate } from "react-router-dom";
import StyledDataTable from "../../components/StyledDataTable";

function PacienteNombreCell({ row }) {
  const initial = row.original.primer_nombre?.charAt(0)?.toUpperCase() || "P";
  const fullName = `${row.original.primer_nombre || ""} ${
    row.original.apellido_paterno || ""
  } ${row.original.apellido_materno || ""}`.trim();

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
        {fullName}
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
  const { navigate, onDelete } = table.options.meta || {};
  return (
    <Stack direction="row" spacing={1} justifyContent="flex-end">
      <IconButton
        color="primary"
        size="small"
        data-testid={`button-cliente-editar-${row.original.id}`}
        onClick={() => navigate(`/pacientes/${row.original.id}/editar`)}
        sx={{ "&:hover": { backgroundColor: "rgba(102, 126, 234, 0.1)" } }}
      >
        <EditIcon />
      </IconButton>
      <IconButton
        color="error"
        size="small"
        data-testid={`button-cliente-eliminar-${row.original.id}`}
        onClick={() => onDelete(row.original.id, row.original.nombre)}
        sx={{ "&:hover": { backgroundColor: "rgba(211, 47, 47, 0.1)" } }}
      >
        <DeleteIcon />
      </IconButton>
    </Stack>
  );
}

export default function PacientesTabList({ items, onDelete }) {
  const navigate = useNavigate();
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [pacienteToDelete, setPacienteToDelete] = useState(null);

  const handleDeleteClick = useCallback((id, nombrePaciente) => {
    setPacienteToDelete({ id, nombrePaciente });
    setOpenDeleteDialog(true);
  }, []);

  const handleDeleteConfirm = () => {
    if (pacienteToDelete) {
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
        size: 250,
        Cell: PacienteNombreCell,
      },
      {
        accessorKey: "rut",
        header: "RUT",
        size: 120,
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
        size: 150,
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
        size: 120,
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
        meta={{ navigate, onDelete: handleDeleteClick }}
        displayColumnDefOptions={{
          "mrt-row-actions": { size: 120 },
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

import { useMemo, useState, useCallback } from "react";
import {
  Stack,
  Typography,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
} from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../lib/api";
import { toast } from "sonner";
import StyledDataTable from "../../components/StyledDataTable";

function formatDocCountLabel(count) {
  if (count <= 0) return "Sí";
  return count === 1 ? "1 documento" : `${count} documentos`;
}

function PacienteNombreCell({ row }) {
  const fullName = `${row.original.paciente_primer_nombre || ""} ${
    row.original.paciente_apellido_paterno || ""
  } ${row.original.paciente_apellido_materno || ""}`.trim();
  return <Typography variant="body2">{fullName}</Typography>;
}

function DiagnosticoCell({ row }) {
  return (
    <Typography
      variant="body2"
      sx={{
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        maxWidth: 200,
      }}
    >
      {row.original.diagnosis || "-"}
    </Typography>
  );
}

function FechaCell({ row }) {
  const fecha = row.original.created_at;
  return fecha ? new Date(fecha).toLocaleDateString("es-CL") : "-";
}

function DocumentosCell({ row }) {
  const documentosCount = row.original.documentos_count || 0;
  const tieneDocumentos = row.original.tiene_documentos || documentosCount > 0;

  if (!tieneDocumentos) {
    return (
      <Stack direction="row" spacing={1} alignItems="center">
        <CancelIcon fontSize="small" color="disabled" />
        <Typography variant="body2" color="text.secondary">
          Sin documentos
        </Typography>
      </Stack>
    );
  }

  return (
    <Stack direction="row" spacing={1} alignItems="center">
      <CheckCircleIcon fontSize="small" color="success" />
      <Typography variant="body2" color="success.main">
        {formatDocCountLabel(documentosCount)}
      </Typography>
    </Stack>
  );
}

function ExamenAccionesCell({ row, table }) {
  const { role, navigate, onEdit, onDelete } = table.options.meta || {};

  if (role === "paciente") {
    return (
      <Stack direction="row" spacing={1} justifyContent="flex-end">
        <IconButton
          size="small"
          onClick={() => navigate(`/examenes/${row.original.id}`)}
          title="Ver detalles"
          aria-label="Ver detalles del examen"
        >
          <VisibilityIcon fontSize="small" />
        </IconButton>
      </Stack>
    );
  }

  return (
    <Stack direction="row" spacing={1} justifyContent="flex-end">
      <IconButton
        size="small"
        onClick={() =>
          onEdit
            ? onEdit(row.original.id)
            : navigate(`/examenes/${row.original.id}`)
        }
        title="Editar"
        aria-label="Editar examen"
      >
        <EditIcon fontSize="small" />
      </IconButton>
      {role === "admin" && (
        <IconButton
          size="small"
          color="error"
          onClick={() =>
            onDelete(row.original.id, row.original.tipo_examen_nombre)
          }
          title="Eliminar"
          aria-label="Eliminar examen"
        >
          <DeleteIcon fontSize="small" />
        </IconButton>
      )}
    </Stack>
  );
}

export default function ExamenesTabList({ items, onLoad, onEdit }) {
  const navigate = useNavigate();
  const { role } = useAuth();
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [examenToDelete, setExamenToDelete] = useState(null);

  const handleDeleteClick = useCallback((id, tipoExamen) => {
    setExamenToDelete({ id, tipoExamen });
    setOpenDeleteDialog(true);
  }, []);

  const handleDeleteConfirm = async () => {
    if (!examenToDelete) return;
    try {
      await api.delete(`/examenes/${examenToDelete.id}`);
      toast.success("Examen eliminado exitosamente");
      setOpenDeleteDialog(false);
      setExamenToDelete(null);
      onLoad();
    } catch (error) {
      toast.error("Error al eliminar el examen: " + error.message);
    }
  };

  const handleDeleteCancel = () => {
    setOpenDeleteDialog(false);
    setExamenToDelete(null);
  };

  const columns = useMemo(
    () => [
      {
        accessorKey: "tipo_examen_nombre",
        header: "Tipo de Examen",
        size: 200,
      },
      ...(role !== "paciente"
        ? [
            {
              accessorKey: "paciente_rut",
              header: "RUT Paciente",
              size: 120,
            },
            {
              accessorKey: "paciente_primer_nombre",
              header: "Paciente",
              size: 250,
              Cell: PacienteNombreCell,
            },
          ]
        : []),
      {
        accessorKey: "diagnosis",
        header: "Diagnóstico",
        size: 200,
        Cell: DiagnosticoCell,
      },
      {
        accessorKey: "created_at",
        header: "Fecha",
        size: 150,
        Cell: FechaCell,
      },
      {
        id: "documentos",
        header: "Documentos",
        size: 130,
        enableColumnFilter: false,
        enableSorting: false,
        Cell: DocumentosCell,
      },
      {
        id: "acciones",
        header: "Acciones",
        size: 120,
        enableColumnFilter: false,
        enableSorting: false,
        enableColumnActions: false,
        Cell: ExamenAccionesCell,
      },
    ],
    [role]
  );

  return (
    <>
      <StyledDataTable
        columns={columns}
        data={items}
        meta={{ role, navigate, onEdit, onDelete: handleDeleteClick }}
        displayColumnDefOptions={{
          "mrt-row-actions": { size: 120 },
        }}
      />

      <Dialog open={openDeleteDialog} onClose={handleDeleteCancel}>
        <DialogTitle>Confirmar eliminación</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Estás seguro de que deseas eliminar el examen{" "}
            <strong>{examenToDelete?.tipoExamen}</strong>? Esta acción no se
            puede deshacer.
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

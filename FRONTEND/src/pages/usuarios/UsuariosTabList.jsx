import { useMemo, useState, useCallback } from "react";
import {
  IconButton,
  Stack,
  Typography,
  Avatar,
  CardContent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import { useAuth } from "../../hooks/useAuth";
import { useNavigate } from "react-router-dom";
import StyledDataTable from "../../components/StyledDataTable";

function UsuarioNombreCell({ row }) {
  const initial = row.original.nombre_usuario?.charAt(0)?.toUpperCase() || "U";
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
        {row.original.nombre_usuario}
      </Typography>
    </Stack>
  );
}

function UsuarioRolCell({ row }) {
  return (
    <Typography variant="body">
      {row.original.rol || row.original.rol_nombre || "N/A"}
    </Typography>
  );
}

function UsuarioCreatedAtCell({ row }) {
  return <Typography variant="body">{row.original.created_at || "N/A"}</Typography>;
}

function UsuarioAccionesCell({ row, table }) {
  const { role, user, navigate, onDelete } = table.options.meta || {};
  const esAdmin = role === "admin" || role === "administrador";
  const puedeEditar =
    esAdmin ||
    (role === "editor" &&
      user?.usuarioId &&
      Number(user.usuarioId) === Number(row.original.id));

  return (
    <Stack direction="row" spacing={1} justifyContent="flex-end">
      {puedeEditar && (
        <IconButton
          color="primary"
          size="small"
          data-testid={`button-usuario-editar-${row.original.id}`}
          onClick={() => navigate(`/usuarios/${row.original.id}/editar`)}
          sx={{ "&:hover": { backgroundColor: "rgba(102, 126, 234, 0.1)" } }}
          title="Editar usuario"
        >
          <EditIcon />
        </IconButton>
      )}
      {esAdmin && (
        <IconButton
          color="error"
          size="small"
          data-testid={`button-usuario-eliminar-${row.original.id}`}
          onClick={() => onDelete(row.original.id, row.original.nombre_usuario)}
          sx={{ "&:hover": { backgroundColor: "rgba(211, 47, 47, 0.1)" } }}
          title="Eliminar usuario"
        >
          <DeleteIcon />
        </IconButton>
      )}
      {!puedeEditar && !esAdmin && (
        <Typography variant="body2" color="text.secondary">
          Solo lectura
        </Typography>
      )}
    </Stack>
  );
}

export default function UsuariosTabList({ items, onDelete }) {
  const { role, user } = useAuth();
  const navigate = useNavigate();
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);

  const handleDeleteClick = useCallback((id, nombreUsuario) => {
    setUserToDelete({ id, nombreUsuario });
    setOpenDeleteDialog(true);
  }, []);

  const handleDeleteConfirm = () => {
    if (userToDelete) {
      onDelete(userToDelete.id);
      setOpenDeleteDialog(false);
      setUserToDelete(null);
    }
  };

  const handleDeleteCancel = () => {
    setOpenDeleteDialog(false);
    setUserToDelete(null);
  };

  const columns = useMemo(
    () => [
      {
        accessorKey: "nombre_usuario",
        header: "Usuario",
        size: 200,
        Cell: UsuarioNombreCell,
      },
      {
        accessorKey: "correo",
        header: "Correo",
        size: 250,
      },
      {
        accessorKey: "rol",
        header: "Rol",
        size: 150,
        Cell: UsuarioRolCell,
      },
      {
        accessorKey: "created_at",
        header: "Creación",
        size: 180,
        Cell: UsuarioCreatedAtCell,
      },
      {
        id: "acciones",
        header: "Acciones",
        size: 120,
        enableColumnFilter: false,
        enableSorting: false,
        enableColumnActions: false,
        Cell: UsuarioAccionesCell,
      },
    ],
    []
  );

  return (
    <CardContent className="!p-0 bg-white">
      <StyledDataTable
        columns={columns}
        data={items}
        meta={{ role, user, navigate, onDelete: handleDeleteClick }}
        displayColumnDefOptions={{
          "mrt-row-actions": { size: 120 },
        }}
      />
      <Dialog
        open={openDeleteDialog}
        onClose={handleDeleteCancel}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
      >
        <DialogTitle id="alert-dialog-title">Confirmar eliminación</DialogTitle>
        <DialogContent>
          <DialogContentText id="alert-dialog-description">
            ¿Estás seguro de que deseas eliminar al usuario{" "}
            <strong>{userToDelete?.nombreUsuario}</strong>? Esta acción no se
            puede deshacer.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={handleDeleteCancel}
            color="inherit"
            data-testid="button-usuario-eliminar-cancelar"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleDeleteConfirm}
            color="error"
            variant="contained"
            autoFocus
            data-testid="button-usuario-eliminar-confirmar"
          >
            Eliminar
          </Button>
        </DialogActions>
      </Dialog>
    </CardContent>
  );
}

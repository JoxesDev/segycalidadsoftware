import { useEffect, useState, useMemo, useCallback } from "react";
import { api } from "../../lib/api";
import { Card, CardContent, Stack, Typography } from "@mui/material";
import HistoryIcon from "@mui/icons-material/History";
import EventIcon from "@mui/icons-material/Event";
import StyledDataTable from "../../components/StyledDataTable";

function formatAuditDate(dateString) {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  return date.toLocaleDateString("es-ES", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AuditIdCell({ row }) {
  return `#${row.original.id}`;
}

function AuditUserCell({ row }) {
  return (
    <Typography variant="body2">
      {row.original.nombre_usuario || `ID: ${row.original.usuario_id || "N/A"}`}
    </Typography>
  );
}

function AuditDateCell({ row }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center">
      <EventIcon fontSize="small" color="action" />
      <Typography variant="body2" color="text.secondary">
        {formatAuditDate(row.original.fecha_hora || row.original.fecha)}
      </Typography>
    </Stack>
  );
}

export default function AuditoriaList() {
  const [items, setItems] = useState([]);

  const load = useCallback(async () => {
    const { data } = await api.get("/auditoria");
    setItems(data || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const columns = useMemo(
    () => [
      { accessorKey: "id", header: "ID", size: 80, Cell: AuditIdCell },
      { accessorKey: "accion", header: "Acción", size: 400 },
      { accessorKey: "nombre_usuario", header: "Usuario", size: 200, Cell: AuditUserCell },
      { accessorKey: "fecha_hora", header: "Fecha y Hora", size: 250, Cell: AuditDateCell },
    ],
    []
  );

  return (
    <Stack spacing={3}>
      <div className="flex flex-row gap-4">
        <HistoryIcon className="text-primary" sx={{ fontSize: 40 }} />
        <div className="flex flex-col pt-1">
          <Typography variant="h5" color="primary">
            Auditoría
          </Typography>
          <Typography variant="body" className="!pt-1 !mt-0 text-gray-800">
            Historial completo de todas las acciones realizadas en el sistema.
            Rastrea cambios, creaciones y eliminaciones.
          </Typography>
        </div>
      </div>

      <Card sx={{ boxShadow: "0 4px 20px rgba(0,0,0,0.1)", borderRadius: 2 }}>
        <CardContent className="!p-0">
          <StyledDataTable columns={columns} data={items} />
        </CardContent>
      </Card>
    </Stack>
  );
}

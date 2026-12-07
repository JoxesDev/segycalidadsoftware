import { useState, useEffect } from "react";
import {
  Button,
  Stack,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Typography,
  CircularProgress,
  Card,
  CardContent,
  Divider,
  Box,
  IconButton,
  Paper,
  Autocomplete,
} from "@mui/material";
import LocalHospitalIcon from "@mui/icons-material/LocalHospital";
import UploadIcon from "@mui/icons-material/Upload";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { api } from "../../lib/api";
import { downloadDocumentById, uploadExamenDocuments } from "../../lib/downloadDoc";
import { toast } from "sonner";
import { useFormik } from "formik";
import * as yup from "yup";
import { useDropzone } from "react-dropzone";
import { useAuth } from "../../hooks/useAuth";

const examenSchema = yup.object().shape({
  tipo_examen_medico_id: yup
    .number()
    .required("El tipo de examen es requerido")
    .positive("Debe seleccionar un tipo de examen"),
  paciente_id: yup
    .number()
    .required("El paciente es requerido")
    .positive("Debe seleccionar un paciente"),
  diagnosis: yup.string().max(2000).optional(),
  tratamiento: yup.string().max(2000).optional(),
  observaciones: yup.string().max(2000).optional(),
  notas: yup.string().max(2000).optional(),
});

function getDropzoneHeading(isDragActive, uploading) {
  if (isDragActive) return "Suelta los archivos aquí";
  if (uploading) return "Subiendo documentos...";
  return "Arrastra archivos aquí";
}

function getSubmitLabel(loading, examenId) {
  if (loading) {
    return examenId ? "Actualizando..." : "Creando...";
  }
  return examenId ? "Actualizar Examen" : "Crear Examen";
}

function PendingFilesList({ files, onRemove }) {
  if (files.length === 0) return null;

  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
        Archivos listos para subir ({files.length})
      </Typography>
      <Stack spacing={1}>
        {files.map((file, index) => (
          <Paper
            key={`${file.name}-${file.size}-${file.lastModified}`}
            sx={{
              p: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              "&:hover": { bgcolor: "action.hover" },
            }}
          >
            <Stack direction="row" spacing={2} alignItems="center" sx={{ flex: 1 }}>
              <DescriptionIcon color="primary" />
              <Box sx={{ flex: 1 }}>
                <Typography variant="body1">{file.name}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </Typography>
              </Box>
            </Stack>
            <IconButton
              color="error"
              onClick={() => onRemove(index)}
              aria-label={`Eliminar ${file.name}`}
            >
              <DeleteIcon />
            </IconButton>
          </Paper>
        ))}
      </Stack>
    </Box>
  );
}

function UploadedDocumentsList({ documentos, onDownload, onDelete }) {
  if (documentos.length === 0) return null;

  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
        Documentos subidos ({documentos.length})
      </Typography>
      <Stack spacing={1}>
        {documentos.map((doc) => (
          <Paper
            key={doc.id}
            sx={{
              p: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              "&:hover": { bgcolor: "action.hover" },
            }}
          >
            <Stack direction="row" spacing={2} alignItems="center" sx={{ flex: 1 }}>
              <DescriptionIcon color="primary" />
              <Box sx={{ flex: 1 }}>
                <Typography variant="body1">
                  {doc.nombre_archivo || `Archivo ${doc.id}`}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {new Date(doc.created_at).toLocaleDateString()}
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                startIcon={<VisibilityIcon />}
                onClick={() => onDownload(doc.id)}
              >
                Ver Documento
              </Button>
              <IconButton
                color="error"
                onClick={() => onDelete(doc.id, doc.nombre_archivo)}
                aria-label={`Eliminar ${doc.nombre_archivo}`}
              >
                <DeleteIcon />
              </IconButton>
            </Stack>
          </Paper>
        ))}
      </Stack>
    </Box>
  );
}

function DocumentosSection({
  examenId,
  getRootProps,
  getInputProps,
  isDragActive,
  uploading,
  pendingFiles,
  documentos,
  onRemovePending,
  onDownload,
  onDelete,
}) {
  return (
    <>
      <Divider sx={{ my: 2 }} />
      <Box>
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
          Documentos del Examen
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {examenId
            ? "Sube las cartas múltiples de resultados de exámenes médicos"
            : "Selecciona los documentos que deseas subir. Se subirán automáticamente al crear el examen."}
        </Typography>

        <Box
          {...getRootProps()}
          sx={{
            border: "2px dashed",
            borderColor: isDragActive ? "primary.main" : "grey.300",
            borderRadius: 2,
            p: 4,
            textAlign: "center",
            cursor: uploading ? "not-allowed" : "pointer",
            bgcolor: isDragActive ? "action.hover" : "background.paper",
            transition: "all 0.2s",
            opacity: uploading ? 0.6 : 1,
            "&:hover": {
              borderColor: uploading ? "grey.300" : "primary.main",
              bgcolor: uploading ? "background.paper" : "action.hover",
            },
          }}
        >
          <input {...getInputProps()} />
          <UploadIcon sx={{ fontSize: 48, color: "text.secondary", mb: 2 }} />
          <Typography variant="h6" sx={{ mb: 1 }}>
            {getDropzoneHeading(isDragActive, uploading)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            o haz clic para seleccionar archivos
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ mt: 1, display: "block" }}
          >
            Solo se permiten archivos PDF (máximo 5MB por archivo)
          </Typography>
        </Box>

        {!examenId && (
          <PendingFilesList files={pendingFiles} onRemove={onRemovePending} />
        )}
        {examenId && (
          <UploadedDocumentsList
            documentos={documentos}
            onDownload={onDownload}
            onDelete={onDelete}
          />
        )}
      </Box>
    </>
  );
}

const CLINICAL_TEXT_FIELDS = [
  { name: "diagnosis", label: "Diagnóstico", rows: 3 },
  { name: "tratamiento", label: "Tratamiento", rows: 3 },
  { name: "observaciones", label: "Observaciones", rows: 3 },
  { name: "notas", label: "Notas", rows: 2 },
];

export default function ExamenForm({
  onSuccess,
  examenId,
  pacienteIdPreseleccionado,
}) {
  const { role } = useAuth();
  const [loading, setLoading] = useState(false);
  const [tiposExamen, setTiposExamen] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [documentos, setDocumentos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]);

  const loadDocumentos = async (targetExamenId = examenId) => {
    if (!targetExamenId) return;
    try {
      const { data } = await api.get(`/documentos/examen/${targetExamenId}`);
      setDocumentos(data || []);
    } catch (error) {
      console.error("Error al cargar documentos:", error);
    }
  };

  const uploadFiles = async (files, targetExamenId, pacienteId) => {
    if (files.length === 0 || !pacienteId) return;
    setUploading(true);
    try {
      await uploadExamenDocuments(files, targetExamenId, pacienteId);
      toast.success("Documentos subidos exitosamente");
      setPendingFiles([]);
      if (targetExamenId) {
        loadDocumentos(targetExamenId);
      }
    } catch {
      toast.error("Error al subir documentos");
    } finally {
      setUploading(false);
    }
  };

  const formik = useFormik({
    initialValues: {
      tipo_examen_medico_id: "",
      paciente_id: "",
      diagnosis: "",
      tratamiento: "",
      observaciones: "",
      notas: "",
    },
    validationSchema: examenSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        if (examenId) {
          await api.put(`/examenes/${examenId}`, values);
          toast.success("Examen actualizado exitosamente");
        } else {
          const { data } = await api.post("/examenes", values);
          const nuevoExamenId = data?.id;
          toast.success("Examen creado exitosamente");
          if (pendingFiles.length > 0 && nuevoExamenId) {
            await uploadFiles(pendingFiles, nuevoExamenId, values.paciente_id);
          }
        }
        formik.resetForm();
        setPendingFiles([]);
        onSuccess();
      } catch {
        // El error ya se maneja en el interceptor
      } finally {
        setLoading(false);
      }
    },
  });

  const loadData = async () => {
    try {
      setLoadingData(true);
      const [tiposRes, pacientesRes] = await Promise.all([
        api.get("/tipo-examen"),
        api.get("/pacientes"),
      ]);
      setTiposExamen(tiposRes.data || []);
      setPacientes(pacientesRes.data || []);
      if (pacienteIdPreseleccionado && !examenId) {
        formik.setFieldValue("paciente_id", pacienteIdPreseleccionado);
      }
    } catch (error) {
      console.error("Error al cargar datos:", error);
    } finally {
      setLoadingData(false);
    }
  };

  const loadExamen = async () => {
    try {
      const { data } = await api.get(`/examenes/${examenId}`);
      formik.setValues({
        tipo_examen_medico_id: data.tipo_examen_medico_id,
        paciente_id: data.paciente_id,
        diagnosis: data.diagnosis || "",
        tratamiento: data.tratamiento || "",
        observaciones: data.observaciones || "",
        notas: data.notas || "",
      });
      loadDocumentos(examenId);
    } catch (error) {
      console.error("Error al cargar examen:", error);
    }
  };

  const handleDeleteDocument = async (documentoId, nombreArchivo) => {
    if (
      !window.confirm(
        `¿Estás seguro de eliminar el documento "${nombreArchivo}"?`
      )
    ) {
      return;
    }
    try {
      await api.delete(`/documentos/${documentoId}`);
      toast.success("Documento eliminado");
      loadDocumentos(examenId);
    } catch {
      // El error ya se maneja en el interceptor
    }
  };

  const onDrop = async (acceptedFiles) => {
    if (!formik.values.paciente_id) {
      toast.error("Debe seleccionar un paciente primero");
      return;
    }
    if (!examenId) {
      setPendingFiles((prev) => [...prev, ...acceptedFiles]);
      toast.success(`${acceptedFiles.length} archivo(s) listo(s) para subir`);
      return;
    }
    await uploadFiles(acceptedFiles, examenId, formik.values.paciente_id);
  };

  const removePendingFile = (index) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    multiple: true,
    disabled: uploading || loading,
  });

  useEffect(() => {
    loadData();
    if (examenId) {
      loadExamen();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examenId]);

  const canManageDocs = role === "medico" || role === "admin";

  return (
    <Stack spacing={3}>
      <Card sx={{ boxShadow: "0 2px 0px rgba(0,0,0,0.1)" }}>
        <CardContent className="!p-6">
          <div className="py-2">
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {examenId ? "Editar examen" : "Registrar nuevo examen"}
            </Typography>
            <Typography variant="body" color="text.secondary">
              {examenId
                ? "Modifica los datos del examen en el sistema."
                : "Ingresa los datos del examen para registrarlo en el sistema."}
            </Typography>
          </div>
          <Divider sx={{ mb: 3, mt: 2 }} />

          {loadingData ? (
            <Stack spacing={2} alignItems="center" sx={{ py: 4 }}>
              <CircularProgress />
              <Typography>Cargando datos...</Typography>
            </Stack>
          ) : (
            <form onSubmit={formik.handleSubmit}>
              <Stack spacing={3}>
                <Autocomplete
                  options={tiposExamen}
                  getOptionLabel={(option) => option.nombre || ""}
                  value={
                    tiposExamen.find(
                      (tipo) => tipo.id === formik.values.tipo_examen_medico_id
                    ) || null
                  }
                  onChange={(_, newValue) => {
                    formik.setFieldValue(
                      "tipo_examen_medico_id",
                      newValue ? newValue.id : ""
                    );
                  }}
                  onBlur={() => {
                    formik.setFieldTouched("tipo_examen_medico_id", true);
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Tipo de Examen"
                      required
                      error={
                        formik.touched.tipo_examen_medico_id &&
                        Boolean(formik.errors.tipo_examen_medico_id)
                      }
                      helperText={
                        formik.touched.tipo_examen_medico_id &&
                        formik.errors.tipo_examen_medico_id
                      }
                    />
                  )}
                  noOptionsText="No se encontraron tipos de examen"
                  loading={loadingData}
                  loadingText="Cargando tipos de examen..."
                />

                <FormControl required>
                  <InputLabel>Paciente</InputLabel>
                  <Select
                    name="paciente_id"
                    value={formik.values.paciente_id}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    label="Paciente"
                    error={
                      formik.touched.paciente_id &&
                      Boolean(formik.errors.paciente_id)
                    }
                  >
                    {pacientes.map((paciente) => (
                      <MenuItem key={paciente.id} value={paciente.id}>
                        {`${paciente.primer_nombre} ${
                          paciente.apellido_paterno
                        } ${paciente.apellido_materno || ""}`.trim()}{" "}
                        - {paciente.rut}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {CLINICAL_TEXT_FIELDS.map((field) => (
                  <TextField
                    key={field.name}
                    label={field.label}
                    name={field.name}
                    value={formik.values[field.name]}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    error={
                      formik.touched[field.name] &&
                      Boolean(formik.errors[field.name])
                    }
                    helperText={
                      formik.touched[field.name] && formik.errors[field.name]
                    }
                    fullWidth
                    multiline
                    rows={field.rows}
                  />
                ))}

                {canManageDocs && (
                  <DocumentosSection
                    examenId={examenId}
                    getRootProps={getRootProps}
                    getInputProps={getInputProps}
                    isDragActive={isDragActive}
                    uploading={uploading}
                    pendingFiles={pendingFiles}
                    documentos={documentos}
                    onRemovePending={removePendingFile}
                    onDownload={downloadDocumentById}
                    onDelete={handleDeleteDocument}
                  />
                )}

                <Stack
                  direction="row"
                  spacing={2}
                  justifyContent="flex-end"
                  sx={{ mt: 2 }}
                >
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<LocalHospitalIcon />}
                    disabled={loading || loadingData || uploading}
                  >
                    {getSubmitLabel(loading, examenId)}
                  </Button>
                </Stack>
              </Stack>
            </form>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}

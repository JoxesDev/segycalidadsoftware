import { api } from "./api";
import { toast } from "sonner";

/**
 * Descarga un documento médico PDF desde la API y dispara la descarga en el navegador.
 */
export async function downloadDocumentById(documentoId) {
  try {
    const response = await api.get(`/documentos/${documentoId}`, {
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `documento-${documentoId}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch {
    toast.error("Error al descargar documento");
  }
}

/**
 * Sube una lista de archivos PDF asociados a un examen y paciente.
 */
export async function uploadExamenDocuments(files, examenId, pacienteId) {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append("documentos", file);
  });
  formData.append("examen_medico_id", examenId);
  formData.append("paciente_id", pacienteId);

  await api.post("/documentos", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
}

import axiosClient from '../api/axiosClient';

/**
 * Descarga segura de un documento clínico cifrado desde el backend (RF-4.2).
 */
export const downloadMedicalDocument = async (doc) => {
  const response = await axiosClient.get(`/documentos/${doc.id}/descargar`, {
    responseType: 'blob',
  });
  const blobUrl = URL.createObjectURL(
    new Blob([response.data], { type: doc.mime_type || 'application/octet-stream' })
  );
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = doc.nombre_original;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
};

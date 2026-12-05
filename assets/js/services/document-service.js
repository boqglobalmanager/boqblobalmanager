import { apiRequest } from "./api.js";

const ALLOWED_BOQ_EXTENSIONS = [".pdf", ".xls", ".xlsx", ".doc", ".docx", ".csv", ".jpg", ".png"];
const MAX_BOQ_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export function validateBoqFile(file) {
  if (!file) {
    return { valid: false, error: "No file selected." };
  }
  const lowerName = file.name.toLowerCase();
  const hasValidExt = ALLOWED_BOQ_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasValidExt) {
    return {
      valid: false,
      error: `Unsupported file type. Allowed: ${ALLOWED_BOQ_EXTENSIONS.join(", ")}`
    };
  }
  if (file.size <= 0 || file.size > MAX_BOQ_FILE_BYTES) {
    return {
      valid: false,
      error: "File size must be greater than 0 bytes and at most 15 MB."
    };
  }
  return { valid: true };
}

export async function registerBoqDocument(payload, orgId = null) {
  return apiRequest("/api/v1/procurement/boq/documents", {
    method: "POST",
    body: payload,
    orgId
  });
}

export async function listBoqItems(documentId, orgId = null) {
  const qs = documentId ? `?documentId=${encodeURIComponent(documentId)}` : "";
  return apiRequest(`/api/v1/procurement/boq/items${qs}`, { method: "GET", orgId });
}

export async function upsertBoqItem(payload, orgId = null) {
  return apiRequest("/api/v1/procurement/boq/items", {
    method: "POST",
    body: payload,
    orgId
  });
}

export async function deleteBoqItem(itemId, orgId = null) {
  return apiRequest(`/api/v1/procurement/boq/items/${encodeURIComponent(itemId)}`, {
    method: "DELETE",
    orgId
  });
}
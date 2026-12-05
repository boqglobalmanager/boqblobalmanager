import { apiRequest } from "./api.js";

export async function searchSuppliers(filters = {}, orgId = null) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      params.set(key, String(value).trim());
    }
  });
  const qs = params.toString() ? `?${params.toString()}` : "";
  return apiRequest(`/api/v1/procurement/suppliers${qs}`, { method: "GET", orgId });
}

export async function createSupplierRecord(payload, orgId = null) {
  return apiRequest("/api/v1/procurement/suppliers", {
    method: "POST",
    body: payload,
    orgId
  });
}

export async function updateSupplierVerification(supplierId, payload, orgId = null) {
  return apiRequest(`/api/v1/procurement/suppliers/${encodeURIComponent(supplierId)}/verification`, {
    method: "PATCH",
    body: payload,
    orgId
  });
}

export async function searchWebSuppliers(payload) {
  return apiRequest("/api/v1/supplier-discovery/search-web", {
    method: "POST",
    body: payload
  });
}

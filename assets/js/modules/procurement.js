import { apiRequest } from "../services/api.js";

export async function fetchProjects(orgId = null) {
  return apiRequest("/api/v1/procurement/projects", { method: "GET", orgId });
}

export async function createProject(payload, orgId = null) {
  return apiRequest("/api/v1/procurement/projects", {
    method: "POST",
    body: payload,
    orgId
  });
}

export async function fetchPurchaseRequests(orgId = null) {
  return apiRequest("/api/v1/procurement/purchase-requests", { method: "GET", orgId });
}

export async function createPurchaseRequest(payload, orgId = null) {
  return apiRequest("/api/v1/procurement/purchase-requests", {
    method: "POST",
    body: payload,
    orgId
  });
}
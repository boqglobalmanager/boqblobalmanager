import { apiRequest } from "./api.js";

export async function evaluateQuotations(payload, orgId = null) {
  return apiRequest("/api/v1/ai/quotations/evaluate", {
    method: "POST",
    body: payload,
    orgId
  });
}

export async function calculateLandedCost(payload, orgId = null) {
  return apiRequest("/api/v1/ai/landed-cost/calculate", {
    method: "POST",
    body: payload,
    orgId
  });
}
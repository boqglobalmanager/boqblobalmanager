import { apiRequest } from "./api.js";

/**
 * Sends a procurement request to the backend AI service.
 * Never calls OpenAI directly from the browser.
 */
export async function analyzeProcurementRequest(payload, orgId = null) {
  return apiRequest("/api/v1/ai/assistant/analyze", {
    method: "POST",
    body: payload,
    orgId
  });
}

export async function extractBoqItemsFromText(payload, orgId = null) {
  return apiRequest("/api/v1/ai/boq/extract", {
    method: "POST",
    body: payload,
    orgId
  });
}

export async function listAiJobsAndRuns(orgId = null) {
  return apiRequest("/api/v1/ai/jobs", {
    method: "GET",
    orgId
  });
}

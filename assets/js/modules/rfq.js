import { apiRequest } from "../services/api.js";

export const RFQ_STATUSES = Object.freeze([
  "draft",
  "pending_approval",
  "approved",
  "sending",
  "sent",
  "responses_received",
  "evaluation",
  "completed",
  "cancelled"
]);

export async function listRfqs(orgId = null) {
  return apiRequest("/api/v1/procurement/rfqs", { method: "GET", orgId });
}

export async function createRfq(payload, orgId = null) {
  return apiRequest("/api/v1/procurement/rfqs", {
    method: "POST",
    body: payload,
    orgId
  });
}

export async function transitionRfqStatus(rfqId, nextStatus, orgId = null) {
  return apiRequest(`/api/v1/procurement/rfqs/${encodeURIComponent(rfqId)}/status`, {
    method: "PATCH",
    body: { status: nextStatus },
    orgId
  });
}
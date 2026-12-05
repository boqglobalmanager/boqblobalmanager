import { apiRequest } from "./api.js";

export async function getCommunicationOverview(orgId = null) {
  return apiRequest("/api/v1/communication/overview", { method: "GET", orgId });
}

export async function saveEmailSettings(payload, orgId = null) {
  return apiRequest("/api/v1/communication/settings", {
    method: "PUT",
    body: payload,
    orgId
  });
}

export async function draftOutboundMessageForApproval(payload, orgId = null) {
  return apiRequest("/api/v1/communication/drafts", {
    method: "POST",
    body: payload,
    orgId
  });
}

export async function updateDraftMessage(messageId, payload, orgId = null) {
  return apiRequest(`/api/v1/communication/drafts/${encodeURIComponent(messageId)}`, {
    method: "PATCH",
    body: payload,
    orgId
  });
}

export async function decideApprovalRequest(approvalId, decision, notes = "", orgId = null) {
  return apiRequest(`/api/v1/communication/approvals/${encodeURIComponent(approvalId)}/decision`, {
    method: "POST",
    body: { decision, notes },
    orgId
  });
}

export async function dispatchApprovedMessage(messageId, orgId = null) {
  return apiRequest(`/api/v1/communication/messages/${encodeURIComponent(messageId)}/send`, {
    method: "POST",
    orgId
  });
}

export async function recordInboundSupplierReply(payload, orgId = null) {
  return apiRequest("/api/v1/communication/inbound", {
    method: "POST",
    body: payload,
    orgId
  });
}
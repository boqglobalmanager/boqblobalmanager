import {
  getCommunicationOverview,
  saveEmailSettings,
  draftOutboundMessageForApproval,
  updateDraftMessage,
  decideApprovalRequest,
  dispatchApprovedMessage,
  recordInboundSupplierReply
} from "../services/email-service.js";

export const COMMUNICATION_MODES = Object.freeze([
  { id: "customer_email", label: "Option A — Customer's Own Email (OAuth)" },
  { id: "ironcrest_email", label: "Option B — BOQ Global Manager Email" },
  { id: "combined", label: "Option C — Combined Communication" }
]);

export const OAUTH_PROVIDERS = Object.freeze([
  { id: "gmail", label: "Gmail (OAuth)" },
  { id: "google_workspace", label: "Google Workspace (OAuth)" },
  { id: "microsoft_365", label: "Outlook / Microsoft 365 (OAuth)" },
  { id: "ironcrest_mail", label: "BOQ Global Manager Dedicated Mail" }
]);

export {
  getCommunicationOverview,
  saveEmailSettings,
  draftOutboundMessageForApproval,
  updateDraftMessage,
  decideApprovalRequest,
  dispatchApprovedMessage,
  recordInboundSupplierReply
};
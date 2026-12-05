import crypto from "node:crypto";
import { adminSupabase } from "../middleware/auth-middleware.js";

function computeMessagePayloadHash({ channel, sender_address, recipient_address, subject, body_text, attachments = [] }) {
  const normalized = JSON.stringify({
    channel: channel || "combined",
    sender_address: String(sender_address || "").trim().toLowerCase(),
    recipient_address: String(recipient_address || "").trim().toLowerCase(),
    subject: String(subject || "").trim(),
    body_text: String(body_text || "").trim(),
    attachments: Array.isArray(attachments) ? attachments : []
  });
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export async function getOverview(req, res) {
  const [{ data: org }, { data: integrations }, { data: messages }, { data: approvals }] = await Promise.all([
    adminSupabase
      .from("organizations")
      .select("id, name, email_mode")
      .eq("id", req.organizationId)
      .single(),
    adminSupabase
      .from("external_integrations")
      .select("id, provider, account_email, status, updated_at")
      .eq("organization_id", req.organizationId),
    adminSupabase
      .from("email_messages")
      .select("*")
      .eq("organization_id", req.organizationId)
      .order("created_at", { ascending: false })
      .limit(50),
    adminSupabase
      .from("approval_requests")
      .select("*")
      .eq("organization_id", req.organizationId)
      .order("created_at", { ascending: false })
      .limit(50)
  ]);

  return res.json({
    emailMode: org?.email_mode || "combined",
    integrations: integrations || [],
    messages: messages || [],
    approvals: approvals || []
  });
}

export async function updateSettings(req, res) {
  const { email_mode, provider, account_email, status } = req.body;
  const validModes = new Set(["customer_email", "ironcrest_email", "combined"]);
  const validProviders = new Set(["gmail", "google_workspace", "microsoft_365", "ironcrest_mail"]);

  if (email_mode && !validModes.has(email_mode)) {
    return res.status(400).json({ error: "Invalid email_mode" });
  }

  if (email_mode) {
    const { error: orgErr } = await adminSupabase
      .from("organizations")
      .update({ email_mode, updated_at: new Date().toISOString() })
      .eq("id", req.organizationId);
    if (orgErr) return res.status(400).json({ error: orgErr.message });
  }

  if (provider && account_email) {
    if (!validProviders.has(provider)) {
      return res.status(400).json({ error: "Invalid email provider" });
    }
    const { data: existing } = await adminSupabase
      .from("external_integrations")
      .select("id")
      .eq("organization_id", req.organizationId)
      .eq("provider", provider)
      .maybeSingle();

    const nextStatus = status === "disconnected" ? "disconnected" : "connected";
    if (existing?.id) {
      await adminSupabase
        .from("external_integrations")
        .update({
          account_email: String(account_email).trim(),
          status: nextStatus,
          updated_at: new Date().toISOString()
        })
        .eq("id", existing.id)
        .eq("organization_id", req.organizationId);
    } else {
      await adminSupabase.from("external_integrations").insert({
        organization_id: req.organizationId,
        provider,
        account_email: String(account_email).trim(),
        status: nextStatus
      });
    }
  }

  await adminSupabase.from("audit_logs").insert({
    organization_id: req.organizationId,
    actor_user_id: req.user.id,
    action: "communication.settings_updated",
    entity_type: "organization",
    entity_id: req.organizationId,
    metadata: { email_mode: email_mode || null, provider: provider || null }
  });

  return res.json({ updated: true });
}

export async function createDraftForApproval(req, res) {
  const {
    rfq_id,
    supplier_id,
    channel,
    sender_address,
    recipient_address,
    subject,
    body_text,
    attachments = []
  } = req.body;

  if (!recipient_address || !subject || !body_text) {
    return res.status(400).json({ error: "recipient_address, subject, and body_text are required" });
  }

  const { data: org } = await adminSupabase
    .from("organizations")
    .select("email_mode")
    .eq("id", req.organizationId)
    .single();

  const resolvedChannel = ["customer_email", "ironcrest_email", "combined"].includes(channel)
    ? channel
    : (org?.email_mode || "combined");

  const resolvedSender =
    sender_address && String(sender_address).trim()
      ? String(sender_address).trim()
      : resolvedChannel === "customer_email"
        ? req.user.email
        : "rfq@ironcrest.invalid";

  const payloadHash = computeMessagePayloadHash({
    channel: resolvedChannel,
    sender_address: resolvedSender,
    recipient_address,
    subject,
    body_text,
    attachments
  });

  const { data: message, error: msgErr } = await adminSupabase
    .from("email_messages")
    .insert({
      organization_id: req.organizationId,
      rfq_id: rfq_id || null,
      supplier_id: supplier_id || null,
      direction: "outbound",
      channel: resolvedChannel,
      subject: String(subject).trim(),
      body_text: String(body_text).trim(),
      sender_address: resolvedSender,
      recipient_address: String(recipient_address).trim()
    })
    .select()
    .single();

  if (msgErr) return res.status(400).json({ error: msgErr.message });

  const { data: approval, error: appErr } = await adminSupabase
    .from("approval_requests")
    .insert({
      organization_id: req.organizationId,
      action_type: "send_email",
      target_entity_type: "email_message",
      target_entity_id: message.id,
      payload_hash: payloadHash,
      status: "pending",
      requested_by: req.user.id
    })
    .select()
    .single();

  if (appErr) return res.status(400).json({ error: appErr.message });

  await adminSupabase
    .from("email_messages")
    .update({ approval_request_id: approval.id })
    .eq("id", message.id)
    .eq("organization_id", req.organizationId);

  await adminSupabase.from("approval_events").insert({
    organization_id: req.organizationId,
    approval_request_id: approval.id,
    event_type: "draft_submitted_for_approval",
    actor_user_id: req.user.id,
    notes: `Outbound draft created (${resolvedChannel})`
  });

  return res.status(201).json({
    message: { ...message, approval_request_id: approval.id },
    approval
  });
}

export async function editDraftMessage(req, res) {
  const { messageId } = req.params;
  const { subject, body_text, recipient_address, channel, attachments = [] } = req.body;

  const { data: existing, error } = await adminSupabase
    .from("email_messages")
    .select("*")
    .eq("id", messageId)
    .eq("organization_id", req.organizationId)
    .single();

  if (error || !existing) {
    return res.status(404).json({ error: "Draft message not found" });
  }

  const nextSubject = subject !== undefined ? String(subject).trim() : existing.subject;
  const nextBody = body_text !== undefined ? String(body_text).trim() : existing.body_text;
  const nextRecipient = recipient_address !== undefined ? String(recipient_address).trim() : existing.recipient_address;
  const nextChannel = channel || existing.channel;

  const newHash = computeMessagePayloadHash({
    channel: nextChannel,
    sender_address: existing.sender_address,
    recipient_address: nextRecipient,
    subject: nextSubject,
    body_text: nextBody,
    attachments
  });

  const { data: updatedMsg, error: updErr } = await adminSupabase
    .from("email_messages")
    .update({
      subject: nextSubject,
      body_text: nextBody,
      recipient_address: nextRecipient,
      channel: nextChannel
    })
    .eq("id", messageId)
    .eq("organization_id", req.organizationId)
    .select()
    .single();

  if (updErr) return res.status(400).json({ error: updErr.message });

  // Any change to an approved or pending draft invalidates prior approval and resets to pending
  if (existing.approval_request_id) {
    await adminSupabase
      .from("approval_requests")
      .update({
        payload_hash: newHash,
        status: "pending",
        decided_by: null,
        decided_at: null
      })
      .eq("id", existing.approval_request_id)
      .eq("organization_id", req.organizationId);

    await adminSupabase.from("approval_events").insert({
      organization_id: req.organizationId,
      approval_request_id: existing.approval_request_id,
      event_type: "approval_invalidated_by_edit",
      actor_user_id: req.user.id,
      notes: "Message content/recipient/attachments modified; re-approval required"
    });
  }

  return res.json({ message: updatedMsg, approvalInvalidated: Boolean(existing.approval_request_id) });
}

export async function decideApproval(req, res) {
  const { approvalId } = req.params;
  const { decision, notes } = req.body;

  if (!["approved", "rejected"].includes(decision)) {
    return res.status(400).json({ error: "decision must be 'approved' or 'rejected'" });
  }

  const { data: approval, error } = await adminSupabase
    .from("approval_requests")
    .select("*")
    .eq("id", approvalId)
    .eq("organization_id", req.organizationId)
    .single();

  if (error || !approval) {
    return res.status(404).json({ error: "Approval request not found" });
  }

  const { data: updated, error: updErr } = await adminSupabase
    .from("approval_requests")
    .update({
      status: decision,
      decided_by: req.user.id,
      decided_at: new Date().toISOString()
    })
    .eq("id", approvalId)
    .eq("organization_id", req.organizationId)
    .select()
    .single();

  if (updErr) return res.status(400).json({ error: updErr.message });

  await adminSupabase.from("approval_events").insert({
    organization_id: req.organizationId,
    approval_request_id: approvalId,
    event_type: `decision_${decision}`,
    actor_user_id: req.user.id,
    notes: notes ? String(notes).trim() : `Marked ${decision}`
  });

  await adminSupabase.from("audit_logs").insert({
    organization_id: req.organizationId,
    actor_user_id: req.user.id,
    action: `approval.${decision}`,
    entity_type: approval.target_entity_type,
    entity_id: approval.target_entity_id,
    metadata: { approval_request_id: approvalId }
  });

  return res.json({ approval: updated });
}

export async function sendApprovedMessage(req, res) {
  const { messageId } = req.params;
  const { attachments = [] } = req.body || {};

  const { data: msg, error: msgErr } = await adminSupabase
    .from("email_messages")
    .select("*")
    .eq("id", messageId)
    .eq("organization_id", req.organizationId)
    .single();

  if (msgErr || !msg) {
    return res.status(404).json({ error: "Message not found" });
  }

  if (!msg.approval_request_id) {
    return res.status(403).json({ error: "Blocked: no approval request exists for this message" });
  }

  const { data: approval, error: appErr } = await adminSupabase
    .from("approval_requests")
    .select("*")
    .eq("id", msg.approval_request_id)
    .eq("organization_id", req.organizationId)
    .single();

  if (appErr || !approval || approval.status !== "approved") {
    return res.status(403).json({ error: "Blocked: customer approval is required before sending external email" });
  }

  const currentHash = computeMessagePayloadHash({
    channel: msg.channel,
    sender_address: msg.sender_address,
    recipient_address: msg.recipient_address,
    subject: msg.subject,
    body_text: msg.body_text,
    attachments
  });

  if (currentHash !== approval.payload_hash) {
    await adminSupabase
      .from("approval_requests")
      .update({ status: "invalidated" })
      .eq("id", approval.id)
      .eq("organization_id", req.organizationId);

    return res.status(409).json({
      error: "Approval invalidated: message content or attachments changed after approval"
    });
  }

  await adminSupabase
    .from("approval_requests")
    .update({ status: "executed" })
    .eq("id", approval.id)
    .eq("organization_id", req.organizationId);

  await adminSupabase.from("audit_logs").insert({
    organization_id: req.organizationId,
    actor_user_id: req.user.id,
    action: "email.dispatched",
    entity_type: "email_message",
    entity_id: msg.id,
    metadata: {
      channel: msg.channel,
      to: msg.recipient_address,
      rfq_id: msg.rfq_id
    }
  });

  return res.json({
    dispatched: true,
    messageId: msg.id,
    channel: msg.channel,
    note: "Recorded as dispatched; wire live Gmail/Microsoft Graph/SMTP transport credentials in server worker for external delivery."
  });
}

export async function ingestInboundReply(req, res) {
  const { rfq_id, supplier_id, sender_address, recipient_address, subject, body_text, channel } = req.body;
  if (!sender_address || !subject || !body_text) {
    return res.status(400).json({ error: "sender_address, subject, and body_text are required" });
  }

  const { data: msg, error } = await adminSupabase
    .from("email_messages")
    .insert({
      organization_id: req.organizationId,
      rfq_id: rfq_id || null,
      supplier_id: supplier_id || null,
      direction: "inbound",
      channel: ["customer_email", "ironcrest_email", "combined"].includes(channel) ? channel : "combined",
      subject: String(subject).trim(),
      body_text: String(body_text).trim(),
      sender_address: String(sender_address).trim(),
      recipient_address: recipient_address ? String(recipient_address).trim() : "rfq@ironcrest.invalid"
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  if (rfq_id) {
    await adminSupabase
      .from("rfqs")
      .update({ status: "responses_received" })
      .eq("id", rfq_id)
      .eq("organization_id", req.organizationId);
  }

  return res.status(201).json({ message: msg });
}
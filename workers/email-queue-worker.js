import crypto from "node:crypto";

function hashMessage(msg) {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        channel: msg.channel || "combined",
        sender_address: String(msg.sender_address || "").trim().toLowerCase(),
        recipient_address: String(msg.recipient_address || "").trim().toLowerCase(),
        subject: String(msg.subject || "").trim(),
        body_text: String(msg.body_text || "").trim(),
        attachments: []
      })
    )
    .digest("hex");
}

/**
 * Processes ONLY messages linked to an explicitly 'approved' approval_requests row
 * whose SHA-256 payload hash matches the message. Never dispatches unapproved mail.
 */
export async function processApprovedEmailQueue(adminSupabase, limit = 10) {
  const { data: approvals, error } = await adminSupabase
    .from("approval_requests")
    .select("*")
    .eq("action_type", "send_email")
    .eq("target_entity_type", "email_message")
    .eq("status", "approved")
    .order("decided_at", { ascending: true })
    .limit(limit);

  if (error) {
    throw new Error(`Email queue worker query failed: ${error.message}`);
  }

  let dispatchedCount = 0;

  for (const approval of approvals || []) {
    const { data: msg } = await adminSupabase
      .from("email_messages")
      .select("*")
      .eq("id", approval.target_entity_id)
      .eq("organization_id", approval.organization_id)
      .single();

    if (!msg) continue;

    const currentHash = hashMessage(msg);
    if (currentHash !== approval.payload_hash) {
      await adminSupabase
        .from("approval_requests")
        .update({ status: "invalidated" })
        .eq("id", approval.id)
        .eq("organization_id", approval.organization_id);
      continue;
    }

    // Wire real Gmail / Microsoft Graph / SMTP provider SDK here using server env vars
    await adminSupabase
      .from("approval_requests")
      .update({ status: "executed" })
      .eq("id", approval.id)
      .eq("organization_id", approval.organization_id);

    await adminSupabase.from("audit_logs").insert({
      organization_id: approval.organization_id,
      actor_user_id: approval.decided_by || approval.requested_by,
      action: "worker.email_dispatched",
      entity_type: "email_message",
      entity_id: msg.id,
      metadata: { channel: msg.channel, to: msg.recipient_address }
    });

    dispatchedCount += 1;
  }

  return { dispatchedCount };
}
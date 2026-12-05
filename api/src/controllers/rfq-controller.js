import { adminSupabase } from "../middleware/auth-middleware.js";

const VALID_RFQ_STATUSES = new Set([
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

export async function getRfqs(req, res) {
  const { data, error } = await adminSupabase
    .from("rfqs")
    .select("*, rfq_items(*), rfq_suppliers(*)")
    .eq("organization_id", req.organizationId)
    .order("created_at", { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ rfqs: data || [] });
}

export async function createRfqRecord(req, res) {
  const {
    project_id,
    rfq_number,
    title,
    language_code,
    delivery_destination,
    payment_terms,
    quote_deadline,
    items = [],
    supplier_ids = []
  } = req.body;

  if (!rfq_number || !title || !delivery_destination) {
    return res.status(400).json({
      error: "rfq_number, title, and delivery_destination are required"
    });
  }

  const { data: rfq, error } = await adminSupabase
    .from("rfqs")
    .insert({
      organization_id: req.organizationId,
      project_id: project_id || null,
      rfq_number: String(rfq_number).trim(),
      title: String(title).trim(),
      language_code: language_code ? String(language_code).trim() : "en",
      delivery_destination: String(delivery_destination).trim(),
      payment_terms: payment_terms ? String(payment_terms).trim() : null,
      quote_deadline: quote_deadline || null,
      status: "draft",
      created_by: req.user.id
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  if (Array.isArray(items) && items.length > 0) {
    const itemRows = items
      .filter((i) => i && i.description && Number(i.quantity) > 0 && i.unit)
      .map((i) => ({
        organization_id: req.organizationId,
        rfq_id: rfq.id,
        boq_item_id: i.boq_item_id || null,
        description: String(i.description).trim(),
        quantity: Number(i.quantity),
        unit: String(i.unit).trim(),
        technical_notes: i.technical_notes ? String(i.technical_notes).trim() : null
      }));
    if (itemRows.length > 0) {
      await adminSupabase.from("rfq_items").insert(itemRows);
    }
  }

  if (Array.isArray(supplier_ids) && supplier_ids.length > 0) {
    const supRows = supplier_ids.map((sid) => ({
      organization_id: req.organizationId,
      rfq_id: rfq.id,
      supplier_id: sid,
      dispatch_status: "pending"
    }));
    await adminSupabase.from("rfq_suppliers").insert(supRows);
  }

  return res.status(201).json({ rfq });
}

export async function updateRfqStatus(req, res) {
  const { rfqId } = req.params;
  const { status } = req.body;

  if (!VALID_RFQ_STATUSES.has(status)) {
    return res.status(400).json({ error: "Invalid RFQ status" });
  }

  // Require approval permission before transitioning to 'approved' or 'sending'
  if ((status === "approved" || status === "sending") &&
      !["organization_owner", "administrator", "procurement_manager"].includes(req.roleSlug)) {
    return res.status(403).json({ error: "Approval permission required to approve or send RFQs" });
  }

  const { data, error } = await adminSupabase
    .from("rfqs")
    .update({ status })
    .eq("id", rfqId)
    .eq("organization_id", req.organizationId)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  await adminSupabase.from("audit_logs").insert({
    organization_id: req.organizationId,
    actor_user_id: req.user.id,
    action: "rfq.status_changed",
    entity_type: "rfq",
    entity_id: rfqId,
    metadata: { status }
  });

  return res.json({ rfq: data });
}
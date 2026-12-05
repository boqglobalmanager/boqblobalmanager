import { adminSupabase } from "../middleware/auth-middleware.js";

export async function listProjects(req, res) {
  const { data, error } = await adminSupabase
    .from("procurement_projects")
    .select("*")
    .eq("organization_id", req.organizationId)
    .order("created_at", { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ projects: data || [] });
}

export async function createProject(req, res) {
  const { title, reference_code, destination_country, destination_city, category_id } = req.body;
  if (!title || !reference_code || !destination_country) {
    return res.status(400).json({
      error: "title, reference_code, and destination_country are required"
    });
  }

  const { data, error } = await adminSupabase
    .from("procurement_projects")
    .insert({
      organization_id: req.organizationId,
      category_id: category_id || null,
      title: String(title).trim(),
      reference_code: String(reference_code).trim(),
      destination_country: String(destination_country).trim(),
      destination_city: destination_city ? String(destination_city).trim() : null,
      status: "active",
      created_by: req.user.id
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  await adminSupabase.from("audit_logs").insert({
    organization_id: req.organizationId,
    actor_user_id: req.user.id,
    action: "project.created",
    entity_type: "procurement_project",
    entity_id: data.id,
    metadata: { reference_code: data.reference_code }
  });

  return res.status(201).json({ project: data });
}

export async function listPurchaseRequests(req, res) {
  const { data, error } = await adminSupabase
    .from("purchase_requests")
    .select("*, procurement_requirements(*)")
    .eq("organization_id", req.organizationId)
    .order("created_at", { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ purchaseRequests: data || [] });
}

export async function createPurchaseRequest(req, res) {
  const { project_id, title, summary, target_currency, specification_text, standards_required, delivery_terms } = req.body;
  if (!title || !specification_text) {
    return res.status(400).json({ error: "title and specification_text are required" });
  }

  const { data: pr, error: prError } = await adminSupabase
    .from("purchase_requests")
    .insert({
      organization_id: req.organizationId,
      project_id: project_id || null,
      title: String(title).trim(),
      summary: summary ? String(summary).trim() : null,
      target_currency: target_currency ? String(target_currency).trim().toUpperCase() : "USD",
      status: "submitted",
      requested_by: req.user.id
    })
    .select()
    .single();

  if (prError) return res.status(400).json({ error: prError.message });

  const { error: reqError } = await adminSupabase
    .from("procurement_requirements")
    .insert({
      organization_id: req.organizationId,
      purchase_request_id: pr.id,
      specification_text: String(specification_text).trim(),
      standards_required: standards_required ? String(standards_required).trim() : null,
      delivery_terms: delivery_terms ? String(delivery_terms).trim() : null
    });

  if (reqError) return res.status(400).json({ error: reqError.message });

  return res.status(201).json({ purchaseRequest: pr });
}
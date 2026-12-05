// api/src/controllers/org-controller.js
import { adminSupabase } from "../middleware/auth-middleware.js";

export async function getActiveOrganization(req, res) {
  const { data, error } = await adminSupabase
    .from("organizations")
    .select("id, name, country, city, business_email, telephone, industry, website, preferred_locale, preferred_currency, email_mode, status")
    .eq("id", req.organizationId)
    .single();

  if (error) return res.status(404).json({ error: "Organisation not found" });

  await adminSupabase.from("audit_logs").insert({
    organization_id: req.organizationId,
    actor_user_id: req.user.id,
    action: "org.viewed",
    entity_type: "organization",
    entity_id: req.organizationId,
    metadata: { role: req.roleSlug }
  });

  return res.json({ organization: data, role: req.roleSlug });
}

export async function updateOrganizationSettings(req, res) {
  const allowedFields = [
    "name", "country", "city", "telephone", "industry",
    "website", "preferred_locale", "preferred_currency", "email_mode"
  ];
  const updates = {};
  for (const key of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(req.body, key)) {
      updates[key] = req.body[key];
    }
  }
  updates.updated_at = new Date().toISOString();

  const { data, error } = await adminSupabase
    .from("organizations")
    .update(updates)
    .eq("id", req.organizationId)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  await adminSupabase.from("audit_logs").insert({
    organization_id: req.organizationId,
    actor_user_id: req.user.id,
    action: "org.settings_updated",
    entity_type: "organization",
    entity_id: req.organizationId,
    metadata: { updatedKeys: Object.keys(updates) }
  });

  return res.json({ organization: data });
}
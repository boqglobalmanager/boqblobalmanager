import { adminSupabase } from "../middleware/auth-middleware.js";

const ADMIN_PLAN_CREDITS = Object.freeze({
  starter_b2b: 250,
  growth_enterprise: 1500,
  global_industrial: 6000
});

/**
 * Verifies that the authenticated caller holds a platform-level admin role
 * via user metadata or an organization_owner/administrator role in the database.
 */
async function requirePlatformAdmin(req, res) {
  const appMetaRole = req.user?.app_metadata?.platform_role || req.user?.user_metadata?.platform_role;
  if (appMetaRole === "platform_admin" || appMetaRole === "super_admin") {
    return true;
  }

  if (["organization_owner", "administrator"].includes(req.roleSlug)) {
    return true;
  }

  const { data: memberships } = await adminSupabase
    .from("organization_members")
    .select("role_id, roles(slug)")
    .eq("user_id", req.user.id)
    .eq("status", "active");

  const hasElevatedRole = (memberships || []).some((m) =>
    ["organization_owner", "administrator"].includes(m.roles?.slug)
  );

  if (!hasElevatedRole) {
    res.status(403).json({ error: "Platform administrator privileges required" });
    return false;
  }

  return true;
}

export async function getAdminOverview(req, res) {
  const allowed = await requirePlatformAdmin(req, res);
  if (!allowed) return;

  const [
    { data: organizations },
    { data: subscriptions },
    { data: aiUsage },
    { data: auditLogs },
    { data: supportTickets }
  ] = await Promise.all([
    adminSupabase
      .from("organizations")
      .select("id, name, slug, email_mode, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    adminSupabase
      .from("subscriptions")
      .select("id, organization_id, plan_code, status, ai_credits_monthly, ai_credits_used, current_period_end")
      .order("created_at", { ascending: false })
      .limit(100),
    adminSupabase
      .from("ai_usage")
      .select("organization_id, credits_consumed, tokens_input, tokens_output, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    adminSupabase
      .from("audit_logs")
      .select("id, organization_id, actor_user_id, action, entity_type, entity_id, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    adminSupabase
      .from("support_tickets")
      .select("id, organization_id, subject, category, priority, status, created_at")
      .order("created_at", { ascending: false })
      .limit(50)
  ]);

  const totalCreditsConsumed = (aiUsage || []).reduce(
    (sum, row) => sum + Number(row.credits_consumed || 0),
    0
  );

  return res.json({
    metrics: {
      organizationCount: (organizations || []).length,
      activeSubscriptionCount: (subscriptions || []).filter((s) => s.status === "active").length,
      totalCreditsConsumed,
      openTicketsCount: (supportTickets || []).filter((t) => t.status === "open" || t.status === "in_progress").length
    },
    organizations: organizations || [],
    subscriptions: subscriptions || [],
    auditLogs: auditLogs || [],
    supportTickets: supportTickets || []
  });
}

export async function setOrganizationSubscription(req, res) {
  const allowed = await requirePlatformAdmin(req, res);
  if (!allowed) return;

  const { organizationId } = req.params;
  const { plan_code } = req.body;
  if (!Object.prototype.hasOwnProperty.call(ADMIN_PLAN_CREDITS, plan_code)) {
    return res.status(400).json({ error: "Invalid plan_code" });
  }

  const now = new Date();
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const monthlyCredits = ADMIN_PLAN_CREDITS[plan_code];

  const { data: sub, error } = await adminSupabase
    .from("subscriptions")
    .insert({
      organization_id: organizationId,
      plan_code,
      status: "active",
      ai_credits_monthly: monthlyCredits,
      ai_credits_used: 0,
      current_period_start: now.toISOString(),
      current_period_end: periodEnd.toISOString()
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  await adminSupabase.from("audit_logs").insert({
    organization_id: organizationId,
    actor_user_id: req.user.id,
    action: "admin.subscription_set",
    entity_type: "subscription",
    entity_id: sub.id,
    metadata: { plan_code, ai_credits_monthly: monthlyCredits }
  });

  return res.status(201).json({ subscription: sub });
}

export async function adjustOrganizationCredits(req, res) {
  const allowed = await requirePlatformAdmin(req, res);
  if (!allowed) return;

  const { organizationId } = req.params;
  const delta = Number(req.body.credits_delta);
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100000) {
    return res.status(400).json({ error: "credits_delta must be a non-zero integer within ±100000" });
  }

  const { data: latestSub } = await adminSupabase
    .from("subscriptions")
    .select("*")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!latestSub) {
    return res.status(404).json({ error: "Subscription record not found for target organization" });
  }

  const nextMonthly = Math.max(0, Number(latestSub.ai_credits_monthly || 0) + delta);
  const { data: updated, error } = await adminSupabase
    .from("subscriptions")
    .update({ ai_credits_monthly: nextMonthly })
    .eq("id", latestSub.id)
    .eq("organization_id", organizationId)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  await adminSupabase.from("audit_logs").insert({
    organization_id: organizationId,
    actor_user_id: req.user.id,
    action: "admin.credits_adjusted",
    entity_type: "subscription",
    entity_id: latestSub.id,
    metadata: { delta, next_monthly_credits: nextMonthly, reason: req.body.reason || "admin_adjustment" }
  });

  return res.json({ subscription: updated });
}
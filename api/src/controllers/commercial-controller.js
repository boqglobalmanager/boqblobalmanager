import { adminSupabase } from "../middleware/auth-middleware.js";

const PLAN_CATALOG = Object.freeze({
  starter_b2b: {
    code: "starter_b2b",
    name: "Starter B2B",
    amount_cents: 14900,
    currency: "USD",
    ai_credits_monthly: 250
  },
  growth_enterprise: {
    code: "growth_enterprise",
    name: "Growth & Multi-Team",
    amount_cents: 49900,
    currency: "USD",
    ai_credits_monthly: 1500
  },
  global_industrial: {
    code: "global_industrial",
    name: "Global Industrial",
    amount_cents: 129000,
    currency: "USD",
    ai_credits_monthly: 6000
  }
});

export async function getOverview(req, res) {
  const [
    { data: subscription },
    { data: invoices },
    { data: payments },
    { data: usageRows },
    { data: tickets }
  ] = await Promise.all([
    adminSupabase
      .from("subscriptions")
      .select("*")
      .eq("organization_id", req.organizationId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    adminSupabase
      .from("invoices")
      .select("*")
      .eq("organization_id", req.organizationId)
      .order("issued_at", { ascending: false })
      .limit(20),
    adminSupabase
      .from("payments")
      .select("*")
      .eq("organization_id", req.organizationId)
      .order("created_at", { ascending: false })
      .limit(20),
    adminSupabase
      .from("ai_usage")
      .select("credits_consumed, tokens_input, tokens_output, created_at")
      .eq("organization_id", req.organizationId)
      .order("created_at", { ascending: false })
      .limit(100),
    adminSupabase
      .from("support_tickets")
      .select("*")
      .eq("organization_id", req.organizationId)
      .order("created_at", { ascending: false })
      .limit(25)
  ]);

  const totalCreditsConsumed = (usageRows || []).reduce(
    (sum, r) => sum + Number(r.credits_consumed || 0),
    0
  );

  const monthlyAllowance = subscription?.ai_credits_monthly ?? 100;
  const usedInPeriod = subscription?.ai_credits_used ?? totalCreditsConsumed;
  const remainingCredits = Math.max(0, monthlyAllowance - usedInPeriod);

  return res.json({
    plans: Object.values(PLAN_CATALOG),
    subscription: subscription || null,
    creditSummary: {
      monthlyAllowance,
      usedInPeriod,
      remainingCredits,
      totalCreditsConsumed,
      usageLimitReached: remainingCredits <= 0
    },
    invoices: invoices || [],
    payments: payments || [],
    tickets: tickets || []
  });
}

export async function upsertSubscription(req, res) {
  const { plan_code, payment_provider } = req.body;
  const plan = PLAN_CATALOG[plan_code];
  if (!plan) {
    return res.status(400).json({ error: "Invalid plan_code" });
  }

  const now = new Date();
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const { data: sub, error: subErr } = await adminSupabase
    .from("subscriptions")
    .insert({
      organization_id: req.organizationId,
      plan_code: plan.code,
      status: "active",
      ai_credits_monthly: plan.ai_credits_monthly,
      ai_credits_used: 0,
      current_period_start: now.toISOString(),
      current_period_end: periodEnd.toISOString()
    })
    .select()
    .single();

  if (subErr) return res.status(400).json({ error: subErr.message });

  const { data: invoice, error: invErr } = await adminSupabase
    .from("invoices")
    .insert({
      organization_id: req.organizationId,
      subscription_id: sub.id,
      amount_cents: plan.amount_cents,
      currency: plan.currency,
      status: "open"
    })
    .select()
    .single();

  if (invErr) return res.status(400).json({ error: invErr.message });

  await adminSupabase.from("payments").insert({
    organization_id: req.organizationId,
    invoice_id: invoice.id,
    provider: payment_provider ? String(payment_provider).trim() : "manual_invoice",
    amount_cents: plan.amount_cents,
    currency: plan.currency,
    status: "pending"
  });

  await adminSupabase.from("audit_logs").insert({
    organization_id: req.organizationId,
    actor_user_id: req.user.id,
    action: "subscription.updated",
    entity_type: "subscription",
    entity_id: sub.id,
    metadata: { plan_code: plan.code, invoice_id: invoice.id }
  });

  return res.status(201).json({ subscription: sub, invoice });
}

export async function addAiCredits(req, res) {
  const creditsToAdd = Number(req.body.credits_to_add);
  if (!Number.isInteger(creditsToAdd) || creditsToAdd <= 0 || creditsToAdd > 100000) {
    return res.status(400).json({ error: "credits_to_add must be a positive integer up to 100000" });
  }

  const { data: latestSub } = await adminSupabase
    .from("subscriptions")
    .select("*")
    .eq("organization_id", req.organizationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!latestSub) {
    return res.status(404).json({ error: "No active subscription found for organisation" });
  }

  const nextAllowance = Number(latestSub.ai_credits_monthly || 0) + creditsToAdd;
  const { data: updated, error } = await adminSupabase
    .from("subscriptions")
    .update({ ai_credits_monthly: nextAllowance })
    .eq("id", latestSub.id)
    .eq("organization_id", req.organizationId)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  await adminSupabase.from("audit_logs").insert({
    organization_id: req.organizationId,
    actor_user_id: req.user.id,
    action: "ai_credits.allocated",
    entity_type: "subscription",
    entity_id: latestSub.id,
    metadata: { credits_added: creditsToAdd, reason: req.body.reason || "top_up" }
  });

  return res.json({ subscription: updated });
}

export async function submitSupportTicket(req, res) {
  const { subject, category, priority, message } = req.body;
  if (!subject || !message) {
    return res.status(400).json({ error: "subject and message are required" });
  }

  const validCategories = new Set(["billing", "ai_credits", "email_integration", "procurement", "general"]);
  const validPriorities = new Set(["low", "normal", "high", "urgent"]);

  const { data: ticket, error } = await adminSupabase
    .from("support_tickets")
    .insert({
      organization_id: req.organizationId,
      created_by: req.user.id,
      subject: String(subject).trim(),
      category: validCategories.has(category) ? category : "general",
      priority: validPriorities.has(priority) ? priority : "normal",
      status: "open",
      message: String(message).trim()
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  return res.status(201).json({ ticket });
}
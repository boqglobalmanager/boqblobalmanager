import { apiRequest } from "../services/api.js";

export const SUBSCRIPTION_PLANS = Object.freeze([
  {
    code: "starter_b2b",
    name: "Starter B2B",
    monthlyCents: 14900,
    currency: "USD",
    aiCreditsMonthly: 250,
    summary: "For small trading companies and contractors starting structured RFQs and BOQs."
  },
  {
    code: "growth_enterprise",
    name: "Growth & Multi-Team",
    monthlyCents: 49900,
    currency: "USD",
    aiCreditsMonthly: 1500,
    summary: "For multi-buyer teams, supplier verification workflows, and approval governance."
  },
  {
    code: "global_industrial",
    name: "Global Industrial",
    monthlyCents: 129000,
    currency: "USD",
    aiCreditsMonthly: 6000,
    summary: "For high-volume manufacturers, EPCs, and global procurement operations."
  }
]);

export async function getCommercialOverview(orgId = null) {
  return apiRequest("/api/v1/commercial/overview", { method: "GET", orgId });
}

export async function selectSubscriptionPlan(planCode, paymentProvider = "manual_invoice", orgId = null) {
  return apiRequest("/api/v1/commercial/subscription", {
    method: "POST",
    body: { plan_code: planCode, payment_provider: paymentProvider },
    orgId
  });
}

export async function allocateAiCredits(creditsToAdd, reason = "top_up", orgId = null) {
  return apiRequest("/api/v1/commercial/ai-credits/allocate", {
    method: "POST",
    body: { credits_to_add: creditsToAdd, reason },
    orgId
  });
}

export async function createSupportTicket(payload, orgId = null) {
  return apiRequest("/api/v1/commercial/support-tickets", {
    method: "POST",
    body: payload,
    orgId
  });
}
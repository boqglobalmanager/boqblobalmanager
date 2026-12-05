import { apiRequest } from "../services/api.js";

export async function getPlatformAdminOverview(orgId = null) {
  return apiRequest("/api/v1/platform-admin/overview", {
    method: "GET",
    orgId
  });
}

export async function updateOrganizationPlanAsAdmin(organizationId, planCode, orgId = null) {
  return apiRequest(`/api/v1/platform-admin/organizations/${encodeURIComponent(organizationId)}/subscription`, {
    method: "PATCH",
    body: { plan_code: planCode },
    orgId
  });
}

export async function adjustOrganizationCreditsAsAdmin(organizationId, creditsDelta, reason = "admin_adjustment", orgId = null) {
  return apiRequest(`/api/v1/platform-admin/organizations/${encodeURIComponent(organizationId)}/credits`, {
    method: "POST",
    body: { credits_delta: creditsDelta, reason },
    orgId
  });
}
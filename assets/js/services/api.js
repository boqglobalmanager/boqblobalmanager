import { APP_CONFIG } from "../config.js";

async function resolveAccessToken() {
  if (typeof window.__ICG_GET_TOKEN__ === "function") {
    return window.__ICG_GET_TOKEN__();
  }
  const raw = window.localStorage.getItem(APP_CONFIG.storageKeys.accessToken || "icg_access_token");
  if (raw) return raw;

  try {
    const { getSupabaseClient } = await import("./supabase.js");
    const supabase = await getSupabaseClient();
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || "";
  } catch (_) {
    return "";
  }
}

export async function apiRequest(path, { method = "GET", body = null, orgId = null } = {}) {
  const configuredBaseUrl = window.__ICG_ENV__?.PUBLIC_API_BASE_URL || APP_CONFIG.apiBaseUrl;
  if (!configuredBaseUrl) {
    throw new Error("The public API server is not configured for this website. Set PUBLIC_API_BASE_URL to your deployed API address.");
  }
  const baseUrl = configuredBaseUrl.replace(/\/$/, "");
  const token = await resolveAccessToken();
  const activeOrg = orgId || window.localStorage.getItem(APP_CONFIG.storageKeys.activeOrgId) || "";

  const headers = {
    "Content-Type": "application/json"
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (activeOrg) {
    headers["x-organization-id"] = activeOrg;
  }

  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      credentials: "include",
      body: body !== null && method !== "GET" ? JSON.stringify(body) : undefined
    });
  } catch (error) {
    throw new Error(`Could not connect to API at ${baseUrl} from ${window.location.origin}. Verify the API is deployed, has CORS enabled for this origin, and the endpoint is reachable.`);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload.message || payload.error;
    throw new Error(detail || `Request failed with status ${response.status}`);
  }
  return payload;
}

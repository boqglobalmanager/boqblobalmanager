import { searchWebSuppliersPayload } from "./controllers/supplier-controller.js";

const ALLOWED_ORIGINS = new Set([
  "https://boqblobalmanager.com",
  "https://www.boqblobalmanager.com",
  "https://boqblobalmanager.github.io",
  "https://boqblobalmanager.pages.dev",
  "https://boqglobalmanager.com",
  "https://www.boqglobalmanager.com",
  "https://boqglobalmanager.github.io",
  "https://boqglobalmanager.pages.dev"
]);

function corsHeaders(origin) {
  const headers = new Headers();
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Credentials", "true");
  }
  headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, X-Organization-Id");
  headers.set("Access-Control-Max-Age", "86400");
  headers.set("Vary", "Origin");
  return headers;
}

function jsonResponse(payload, status = 200, origin = null) {
  const headers = corsHeaders(origin);
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(payload), { status, headers });
}

async function requireSupabaseAuth(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return null;

  const supabaseUrl = env.SUPABASE_URL;
  if (!supabaseUrl) return null;

  const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: env.SUPABASE_SERVICE_ROLE_KEY || token
    }
  });
  if (!response.ok) return null;
  return response.json().catch(() => null);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      if (origin && !ALLOWED_ORIGINS.has(origin)) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (url.pathname === "/health") {
      return jsonResponse({
        status: "ok",
        service: "ironcrest-global-api",
        timestamp: new Date().toISOString()
      }, 200, origin);
    }

    if (url.pathname === "/api/v1/supplier-discovery/search-web") {
      if (request.method !== "POST") {
        return jsonResponse({ error: "Method not allowed" }, 405, origin);
      }

      try {
        const user = await requireSupabaseAuth(request, env);
        if (!user) {
          return jsonResponse({ error: "Missing or invalid bearer token" }, 401, origin);
        }
        const body = await request.json();
        const result = await searchWebSuppliersPayload(body, env);
        return jsonResponse(result.payload, result.status, origin);
      } catch (error) {
        console.error("Supplier search failed:", error);
        return jsonResponse({ error: "Internal API error" }, 500, origin);
      }
    }

    return jsonResponse({ error: "Not found" }, 404, origin);
  }
};

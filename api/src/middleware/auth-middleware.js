import { createClient } from "@supabase/supabase-js";

let adminSupabaseInstance;

function getAdminSupabase() {
  if (!adminSupabaseInstance) {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Supabase backend credentials are not configured.");
    }
    adminSupabaseInstance = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
  }
  return adminSupabaseInstance;
}

// Initialize on the first database request so the Worker can be deployed before
// its encrypted Supabase secrets are attached in Cloudflare.
export const adminSupabase = new Proxy({}, {
  get(_target, property) {
    const client = getAdminSupabase();
    const value = client[property];
    return typeof value === "function" ? value.bind(client) : value;
  }
});

async function getAuthenticatedUser(req) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    const error = new Error("Missing bearer token");
    error.status = 401;
    throw error;
  }

  const { data, error } = await getAdminSupabase().auth.getUser(token);
  if (error || !data?.user) {
    const authError = new Error("Invalid or expired session token");
    authError.status = 401;
    throw authError;
  }
  return { user: data.user, token };
}

/** Verifies a Supabase session without requiring organization membership. */
export async function requireAuth(req, res, next) {
  try {
    const { user, token } = await getAuthenticatedUser(req);
    req.user = user;
    req.accessToken = token;
    return next();
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.status ? err.message : "Authentication middleware error" });
  }
}

/** Verifies Bearer JWT and loads active organization membership & role. */
export async function requireAuthAndOrg(req, res, next) {
  try {
    const { user, token } = await getAuthenticatedUser(req);
    req.user = user;
    req.accessToken = token;

    const orgId = req.headers["x-organization-id"] || req.body?.organization_id || req.query?.organization_id;
    if (!orgId) {
      return res.status(400).json({ error: "Organization context is required" });
    }

    const scopedSupabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } }
    });

    const { data: membership, error: memError } = await scopedSupabase
      .from("organization_members")
      .select("id, organization_id, user_id, status, roles(slug, name)")
      .eq("organization_id", orgId)
      .eq("user_id", user.id)
      .eq("status", "active")
      .single();

    if (memError || !membership) {
      return res.status(403).json({ error: "Forbidden: no active membership in target organisation" });
    }

    req.organizationId = orgId;
    req.roleSlug = membership.roles?.slug || "viewer";
    return next();
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.status ? err.message : "Authentication middleware error" });
  }
}

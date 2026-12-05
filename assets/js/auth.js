import { APP_CONFIG } from "./config.js";
import { getSupabaseClient } from "./services/supabase.js";

export async function getCurrentSession() {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function signInWithEmail(email, password) {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signInWithGoogle(redirectTo) {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: redirectTo || `${window.location.origin}/dashboard.html` }
  });
  if (error) throw error;
  return data;
}

export async function requestPasswordReset(email, redirectTo) {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: redirectTo || `${window.location.origin}/login.html`
  });
  if (error) throw error;
  return data;
}

export async function signOutUser() {
  const supabase = await getSupabaseClient();
  window.localStorage.removeItem(APP_CONFIG.storageKeys.activeOrgId);
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function registerUserAndOrganization(payload) {
  const supabase = await getSupabaseClient();

  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: payload.businessEmail,
    password: payload.password,
    options: {
      data: {
        full_name: payload.fullName || payload.companyName,
        preferred_locale: payload.preferredLanguage || "en",
        preferred_currency: payload.preferredCurrency || "USD"
      }
    }
  });

  if (authError) throw authError;
  if (!authData.user) {
    throw new Error("Registration succeeded; check your inbox to verify your email.");
  }

  // Upsert user profile
  const { error: profileError } = await supabase.from("profiles").upsert({
    id: authData.user.id,
    email: payload.businessEmail,
    full_name: payload.fullName || payload.companyName,
    preferred_locale: payload.preferredLanguage || "en",
    preferred_currency: payload.preferredCurrency || "USD"
  });
  if (profileError) throw profileError;

  // Create organization (requires active session if RLS requires auth.uid())
  if (!authData.session) {
    return { user: authData.user, requiresEmailVerification: true };
  }

  const { data: orgData, error: orgError } = await supabase
    .from("organizations")
    .insert({
      name: payload.companyName,
      country: payload.country,
      city: payload.city,
      business_email: payload.businessEmail,
      telephone: payload.telephone || null,
      industry: payload.industry,
      website: payload.website || null,
      preferred_locale: payload.preferredLanguage || "en",
      preferred_currency: payload.preferredCurrency || "USD",
      created_by: authData.user.id
    })
    .select()
    .single();
  if (orgError) throw orgError;

  const { data: ownerRole, error: roleError } = await supabase
    .from("roles")
    .select("id")
    .eq("slug", "organization_owner")
    .is("organization_id", null)
    .single();
  if (roleError) throw roleError;

  const { error: memberError } = await supabase.from("organization_members").insert({
    organization_id: orgData.id,
    user_id: authData.user.id,
    role_id: ownerRole.id,
    status: "active"
  });
  if (memberError) throw memberError;

  window.localStorage.setItem(APP_CONFIG.storageKeys.activeOrgId, orgData.id);
  return { user: authData.user, organization: orgData, requiresEmailVerification: false };
}

export async function listUserOrganizations() {
  const supabase = await getSupabaseClient();
  const { data: userRes, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userRes.user) return [];

  const { data, error } = await supabase
    .from("organization_members")
    .select("organization_id, status, organizations(id, name, country, city, industry, preferred_locale, preferred_currency), roles(slug, name)")
    .eq("user_id", userRes.user.id)
    .eq("status", "active");

  if (error) throw error;
  return data || [];
}
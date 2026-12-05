import { APP_CONFIG } from "../config.js";

let clientInstance = null;

/**
 * Loads the Supabase browser client using the public anon key only.
 * Never place service_role keys or secrets in frontend code.
 */
export async function getSupabaseClient() {
  if (clientInstance) return clientInstance;

  if (!APP_CONFIG.supabaseUrl || !APP_CONFIG.supabaseAnonKey) {
    throw new Error("Supabase public URL or anon key is not configured in assets/js/config.js.");
  }

  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.78.0/+esm");
  clientInstance = createClient(APP_CONFIG.supabaseUrl, APP_CONFIG.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  return clientInstance;
}
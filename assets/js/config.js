import { BRAND_CONFIG } from "./brand.js";
import { PUBLIC_API_BASE_URL } from "./deployment-config.js";

/**
 * Frontend configuration.
 * Only public non-secret values belong here; override via window.__ICG_ENV__ if injected.
 */
const injected = typeof window !== "undefined" && window.__ICG_ENV__ ? window.__ICG_ENV__ : {};
const isLocalDevelopment = typeof window !== "undefined"
  && ["localhost", "127.0.0.1"].includes(window.location.hostname);

export const APP_CONFIG = Object.freeze({
  brandName: BRAND_CONFIG.name,
  domain: injected.PUBLIC_BRAND_DOMAIN || BRAND_CONFIG.domain,
  supabaseUrl: injected.PUBLIC_SUPABASE_URL || "https://frktpdjkkjzvgeshbcwo.supabase.co",
  supabaseAnonKey: injected.PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_RLgQcGgjd_XIl2tgBQBiBw_yXe_vFtm",
  // localhost is only valid for a developer's own machine. Production must
  // inject the globally reachable API origin during deployment.
  apiBaseUrl: injected.PUBLIC_API_BASE_URL || PUBLIC_API_BASE_URL || (isLocalDevelopment ? "http://localhost:4000" : ""),
  storageKeys: {
    activeOrgId: "icg_active_org_id",
    locale: "icg_locale",
    theme: "icg_theme"
  }
});

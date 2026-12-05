/**
 * UI convenience helper for role-based display state.
 * Security enforcement MUST always occur server-side and via Supabase RLS.
 */
const ROLE_PERMISSIONS = Object.freeze({
  organization_owner: [
    "org.manage", "team.manage", "procurement.write",
    "procurement.approve", "finance.approve", "records.read"
  ],
  administrator: [
    "org.manage", "team.manage", "procurement.write",
    "procurement.approve", "records.read"
  ],
  procurement_manager: [
    "procurement.write", "procurement.approve", "records.read"
  ],
  procurement_officer: [
    "procurement.write", "records.read"
  ],
  finance_manager: [
    "finance.approve", "records.read"
  ],
  technical_evaluator: [
    "records.read"
  ],
  viewer: [
    "records.read"
  ]
});

export function canPerform(roleSlug, permissionCode) {
  if (!roleSlug || !permissionCode) return false;
  const allowed = ROLE_PERMISSIONS[roleSlug] || [];
  return allowed.includes(permissionCode);
}
const POLICY_MAP = Object.freeze({
  "org.manage": ["organization_owner", "administrator"],
  "team.manage": ["organization_owner", "administrator"],
  "procurement.write": ["organization_owner", "administrator", "procurement_manager", "procurement_officer"],
  "procurement.approve": ["organization_owner", "administrator", "procurement_manager"],
  "finance.approve": ["organization_owner", "administrator", "finance_manager"],
  "records.read": [
    "organization_owner", "administrator", "procurement_manager",
    "procurement_officer", "finance_manager", "technical_evaluator", "viewer"
  ]
});

export function requirePermission(permissionCode) {
  return (req, res, next) => {
    const allowedRoles = POLICY_MAP[permissionCode] || [];
    if (!req.roleSlug || !allowedRoles.includes(req.roleSlug)) {
      return res.status(403).json({
        error: "Forbidden: insufficient role permission",
        requiredPermission: permissionCode
      });
    }
    return next();
  };
}
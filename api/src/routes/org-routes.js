// api/src/routes/org-routes.js
import { Router } from "express";
import { requireAuthAndOrg } from "../middleware/auth-middleware.js";
import { requirePermission } from "../policies/rbac-policy.js";
import { getActiveOrganization, updateOrganizationSettings } from "../controllers/org-controller.js";

const router = Router();

router.get("/current", requireAuthAndOrg, requirePermission("records.read"), getActiveOrganization);
router.patch("/current", requireAuthAndOrg, requirePermission("org.manage"), updateOrganizationSettings);

export default router;
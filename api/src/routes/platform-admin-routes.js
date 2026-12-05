// api/src/routes/platform-admin-routes.js
import { Router } from "express";
import { requireAuthAndOrg } from "../middleware/auth-middleware.js";
import { requirePermission } from "../policies/rbac-policy.js";
import {
  getAdminOverview,
  setOrganizationSubscription,
  adjustOrganizationCredits
} from "../controllers/platform-admin-controller.js";

const router = Router();

router.use(requireAuthAndOrg);

router.get("/overview", requirePermission("records.read"), getAdminOverview);
router.patch("/organizations/:organizationId/subscription", requirePermission("org.manage"), setOrganizationSubscription);
router.post("/organizations/:organizationId/credits", requirePermission("org.manage"), adjustOrganizationCredits);

export default router;
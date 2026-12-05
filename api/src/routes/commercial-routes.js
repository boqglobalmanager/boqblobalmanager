// api/src/routes/commercial-routes.js
import { Router } from "express";
import { requireAuthAndOrg } from "../middleware/auth-middleware.js";
import { requirePermission } from "../policies/rbac-policy.js";
import {
  getOverview,
  upsertSubscription,
  addAiCredits,
  submitSupportTicket
} from "../controllers/commercial-controller.js";

const router = Router();

router.use(requireAuthAndOrg);

router.get("/overview", requirePermission("records.read"), getOverview);
router.post("/subscription", requirePermission("org.manage"), upsertSubscription);
router.post("/ai-credits/allocate", requirePermission("org.manage"), addAiCredits);
router.post("/support-tickets", requirePermission("records.read"), submitSupportTicket);

export default router;
// api/src/routes/communication-routes.js (complete Phase 5 file)
import { Router } from "express";
import { requireAuthAndOrg } from "../middleware/auth-middleware.js";
import { requirePermission } from "../policies/rbac-policy.js";
import {
  getOverview,
  updateSettings,
  createDraftForApproval,
  editDraftMessage,
  decideApproval,
  sendApprovedMessage,
  ingestInboundReply
} from "../controllers/communication-controller.js";

const router = Router();

router.use(requireAuthAndOrg);

router.get("/overview", requirePermission("records.read"), getOverview);
router.put("/settings", requirePermission("org.manage"), updateSettings);
router.post("/drafts", requirePermission("procurement.write"), createDraftForApproval);
router.patch("/drafts/:messageId", requirePermission("procurement.write"), editDraftMessage);
router.post("/approvals/:approvalId/decision", requirePermission("procurement.approve"), decideApproval);
router.post("/messages/:messageId/send", requirePermission("procurement.approve"), sendApprovedMessage);
router.post("/inbound", requirePermission("procurement.write"), ingestInboundReply);

export default router;
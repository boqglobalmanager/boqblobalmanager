// api/src/routes/ai-procurement-routes.js (complete Phase 6 file)
import { Router } from "express";
import { requireAuthAndOrg } from "../middleware/auth-middleware.js";
import { requirePermission } from "../policies/rbac-policy.js";
import {
  extractBoqItemsWithAI,
  analyzeAssistantRequest,
  getAiJobs,
  evaluateQuotationOffers,
  calculateImportLandedCost
} from "../controllers/ai-procurement-controller.js";
import { translateSupplierCorrespondence } from "../controllers/translation-controller.js";

const router = Router();

router.use(requireAuthAndOrg);

router.post("/boq/extract", requirePermission("procurement.write"), extractBoqItemsWithAI);
router.post("/correspondence/translate", requirePermission("procurement.write"), translateSupplierCorrespondence);
router.post("/assistant/analyze", requirePermission("procurement.write"), analyzeAssistantRequest);
router.get("/jobs", requirePermission("records.read"), getAiJobs);
router.post("/quotations/evaluate", requirePermission("records.read"), evaluateQuotationOffers);
router.post("/landed-cost/calculate", requirePermission("records.read"), calculateImportLandedCost);

export default router;

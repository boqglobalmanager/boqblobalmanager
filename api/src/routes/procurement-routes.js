// api/src/routes/procurement-routes.js
import { Router } from "express";
import { requireAuthAndOrg } from "../middleware/auth-middleware.js";
import { requirePermission } from "../policies/rbac-policy.js";
import {
  listProjects,
  createProject,
  listPurchaseRequests,
  createPurchaseRequest
} from "../controllers/procurement-controller.js";
import {
  createBoqDocument,
  getBoqItems,
  saveBoqItem,
  removeBoqItem
} from "../controllers/boq-controller.js";
import {
  getSuppliers,
  createSupplier,
  setSupplierVerification
} from "../controllers/supplier-controller.js";
import {
  getRfqs,
  createRfqRecord,
  updateRfqStatus
} from "../controllers/rfq-controller.js";

const router = Router();

router.use(requireAuthAndOrg);

// Projects & Purchase Requests
router.get("/projects", requirePermission("records.read"), listProjects);
router.post("/projects", requirePermission("procurement.write"), createProject);
router.get("/purchase-requests", requirePermission("records.read"), listPurchaseRequests);
router.post("/purchase-requests", requirePermission("procurement.write"), createPurchaseRequest);

// BOQ Documents & Items
router.post("/boq/documents", requirePermission("procurement.write"), createBoqDocument);
router.get("/boq/items", requirePermission("records.read"), getBoqItems);
router.post("/boq/items", requirePermission("procurement.write"), saveBoqItem);
router.delete("/boq/items/:itemId", requirePermission("procurement.write"), removeBoqItem);

// Suppliers & Verification
router.get("/suppliers", requirePermission("records.read"), getSuppliers);
router.post("/suppliers", requirePermission("procurement.write"), createSupplier);
router.patch("/suppliers/:supplierId/verification", requirePermission("procurement.approve"), setSupplierVerification);

// RFQs
router.get("/rfqs", requirePermission("records.read"), getRfqs);
router.post("/rfqs", requirePermission("procurement.write"), createRfqRecord);
router.patch("/rfqs/:rfqId/status", requirePermission("procurement.write"), updateRfqStatus);

export default router;

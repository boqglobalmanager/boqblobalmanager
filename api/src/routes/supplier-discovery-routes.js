import { Router } from "express";
import { requireAuth } from "../middleware/auth-middleware.js";
import { searchWebSuppliers } from "../controllers/supplier-controller.js";

const router = Router();

// This searches public web sources and does not access tenant records.
router.post("/search-web", requireAuth, searchWebSuppliers);

export default router;

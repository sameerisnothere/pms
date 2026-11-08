import { Router } from "express";
import surgeries from "../controllers/surgeriesController.js";
import { authenticate, requirePermission } from "../middleware/auth.js";

// Doctor and assistant can book; only the doctor can cancel or complete.
const router = Router();
router.use(authenticate);

router.get("/", requirePermission("surgeries.schedule"), surgeries.list);
router.post("/", requirePermission("surgeries.schedule"), surgeries.create);
router.put("/:id", requirePermission("surgeries.schedule"), surgeries.update);
router.post("/:id/cancel", requirePermission("surgeries.cancel"), surgeries.cancel);
router.post("/:id/complete", requirePermission("records.manage"), surgeries.complete);

export default router;

import { Router } from "express";
import { allergies, conditions, surgical, family } from "../controllers/historyController.js";
import { resourceRouter } from "./_resource.js";

// Mounts the four patient-history sub-resources under /api/history/*.
// All are doctor-only (records.manage). Filter by ?patient_id= on list.
const router = Router();

router.use("/allergies", resourceRouter(allergies, "records.manage"));
router.use("/conditions", resourceRouter(conditions, "records.manage"));
router.use("/surgical", resourceRouter(surgical, "records.manage"));
router.use("/family", resourceRouter(family, "records.manage"));

export default router;

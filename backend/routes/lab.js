import { Router } from "express";
import { tests, orders, results } from "../controllers/labController.js";
import { resourceRouter } from "./_resource.js";

// Lab endpoints under /api/lab/*. All gated by labs.manage (doctor-only).
const router = Router();

router.use("/tests", resourceRouter(tests, "labs.manage"));
router.use("/orders", resourceRouter(orders, "labs.manage"));
router.use("/results", resourceRouter(results, "labs.manage"));

export default router;

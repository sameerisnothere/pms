import { Router } from "express";
import { tests, orders, results, investigations } from "../controllers/labController.js";
import { authenticate, requirePermission } from "../middleware/auth.js";
import { resourceRouter } from "./_resource.js";

// Lab endpoints under /api/lab/*. All gated by labs.manage (doctor-only).
const router = Router();

router.use("/tests", resourceRouter(tests, "labs.manage"));
router.use("/orders", resourceRouter(orders, "labs.manage"));
router.use("/results", resourceRouter(results, "labs.manage"));

const investigationsRouter = Router();
investigationsRouter.use(authenticate, requirePermission("labs.manage"));
investigationsRouter.get("/", investigations.list);
investigationsRouter.post("/", investigations.create);
investigationsRouter.post("/:itemId/result", investigations.addResult);
router.use("/investigations", investigationsRouter);

export default router;

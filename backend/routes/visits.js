import visitsController from "../controllers/visitsController.js";
import { requirePermission } from "../middleware/auth.js";
import { resourceRouter } from "./_resource.js";

// Clinical records are doctor-only (records.manage). The one exception is
// check-in, which lets the assistant put a patient in the doctor's queue.
const router = resourceRouter(visitsController, "records.manage");

router.post("/check-in", requirePermission("visits.checkin"), visitsController.checkIn);
router.post("/:id/seen", requirePermission("records.manage"), visitsController.markSeen);
router.get("/:id/full", requirePermission("records.manage"), visitsController.full);

export default router;

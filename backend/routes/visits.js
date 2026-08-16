import visitsController from "../controllers/visitsController.js";
import { resourceRouter } from "./_resource.js";

// Clinical records are doctor-only (records.manage).
export default resourceRouter(visitsController, "records.manage");

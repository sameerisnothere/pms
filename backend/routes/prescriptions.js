import prescriptionsController from "../controllers/prescriptionsController.js";
import { resourceRouter } from "./_resource.js";

export default resourceRouter(prescriptionsController, "records.manage");

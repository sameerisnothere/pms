import appointmentsController from "../controllers/appointmentsController.js";
import { resourceRouter } from "./_resource.js";

export default resourceRouter(appointmentsController, "records.manage");

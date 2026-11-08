import diagnosesController from "../controllers/diagnosesController.js";
import { resourceRouter } from "./_resource.js";

export default resourceRouter(diagnosesController, "records.manage");

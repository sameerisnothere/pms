import patientsController from "../controllers/patientsController.js";
import { resourceRouter } from "./_resource.js";

// Patients use fine-grained permissions (assistant can add + view only).
export default resourceRouter(patientsController, {
  read: "patients.read",
  create: "patients.create",
  update: "patients.update",
  remove: "patients.delete",
});

import { crud } from "./crudFactory.js";

// Clinical encounters. visit_date defaults to now() in the DB.
export default crud({
  table: "visits",
  fields: [
    "patient_id",
    "doctor_id",
    "appointment_id",
    "visit_type",
    "chief_complaint",
    "history_present_illness",
    "examination_findings",
    "treatment_plan",
    "follow_up_date",
  ],
  required: ["patient_id", "doctor_id"],
  filters: ["patient_id", "doctor_id"],
  orderBy: "visit_date DESC",
});

import { crud } from "./crudFactory.js";

export default crud({
  table: "diagnoses",
  fields: ["visit_id", "patient_id", "icd10_code", "description", "diagnosis_type"],
  required: ["visit_id", "patient_id", "description"],
  filters: ["visit_id", "patient_id"],
});

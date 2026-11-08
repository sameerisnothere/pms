import { query } from "../db.js";
import { crud } from "./crudFactory.js";

// Patient history sub-resources. Each is filtered by ?patient_id= on list.

export const allergies = crud({
  table: "allergies",
  fields: ["patient_id", "allergen", "reaction", "severity"],
  required: ["patient_id", "allergen"],
  filters: ["patient_id"],
  orderBy: "noted_at DESC",
  // A recorded allergy means the screening answer can no longer be No.
  afterCreate: (row) =>
    query("UPDATE patients SET has_allergies = TRUE WHERE id = $1", [row.patient_id]),
});

export const conditions = crud({
  table: "medical_conditions",
  fields: ["patient_id", "condition", "since", "status", "notes"],
  required: ["patient_id", "condition"],
  filters: ["patient_id"],
  orderBy: "id DESC",
});

export const surgical = crud({
  table: "surgical_history",
  fields: ["patient_id", "procedure", "performed_on", "hospital", "notes"],
  required: ["patient_id", "procedure"],
  filters: ["patient_id"],
  orderBy: "performed_on DESC NULLS LAST",
});

export const family = crud({
  table: "family_history",
  fields: ["patient_id", "relation", "condition", "notes"],
  required: ["patient_id", "condition"],
  filters: ["patient_id"],
  orderBy: "id DESC",
});

import { crud } from "./crudFactory.js";

// Columns a client may set. mrn is DB-generated; registered_by comes from the
// authenticated user (see beforeCreate), never the request body.
const PATIENT_FIELDS = [
  "first_name",
  "last_name",
  "guardian_name",
  "guardian_relation",
  "cnic",
  "date_of_birth",
  "gender",
  "marital_status",
  "phone",
  "alternate_phone",
  "email",
  "address",
  "city",
  "province",
  "blood_group",
  "occupation",
  "emergency_contact_name",
  "emergency_contact_phone",
];

export default crud({
  table: "patients",
  fields: PATIENT_FIELDS,
  required: ["first_name", "last_name"],
  searchFields: ["first_name", "last_name", "email", "phone", "cnic", "mrn"],
  beforeCreate: (req) => ({ extraCols: ["registered_by"], extraVals: [req.user.id] }),
});

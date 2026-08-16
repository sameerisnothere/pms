import { crud } from "./crudFactory.js";

export default crud({
  table: "appointments",
  fields: ["patient_id", "doctor_id", "scheduled_at", "duration_min", "status", "reason"],
  required: ["patient_id", "doctor_id", "scheduled_at"],
  filters: ["patient_id", "doctor_id", "status"],
  orderBy: "scheduled_at DESC",
  beforeCreate: (req) => ({ extraCols: ["created_by"], extraVals: [req.user.id] }),
});

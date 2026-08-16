import { query } from "../db.js";
import { crud } from "./crudFactory.js";

// get/create/update/remove come from the factory; list is custom so it can join
// the patient's name/MRN for a friendly appointments view.
const base = crud({
  table: "appointments",
  fields: ["patient_id", "doctor_id", "scheduled_at", "duration_min", "status", "reason"],
  required: ["patient_id", "doctor_id", "scheduled_at"],
  filters: ["patient_id", "doctor_id", "status"],
  orderBy: "scheduled_at DESC",
  beforeCreate: (req) => ({ extraCols: ["created_by"], extraVals: [req.user.id] }),
});

async function list(req, res, next) {
  try {
    const clauses = [];
    const params = [];
    for (const f of ["patient_id", "status"]) {
      if (req.query[f] !== undefined) {
        params.push(req.query[f]);
        clauses.push(`a.${f} = $${params.length}`);
      }
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const { rows } = await query(
      `SELECT a.*, p.first_name, p.last_name, p.mrn
         FROM appointments a
         JOIN patients p ON p.id = a.patient_id
         ${where}
        ORDER BY a.scheduled_at DESC`,
      params
    );
    res.json(rows);
  } catch (e) {
    next(e);
  }
}

export default { ...base, list };

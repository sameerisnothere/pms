import { query, withTransaction, httpError } from "../db.js";
import { crud } from "./crudFactory.js";
import { SCREENING_FIELDS, validateScreening, validateVitals, createWaitingVisit } from "./intake.js";
import { investigationRows } from "./labController.js";
import { SURGERY_SELECT } from "./surgeriesController.js";

// Clinical encounters. visit_date defaults to now() in the DB. A visit the
// doctor creates or writes up has been seen, so it never shows as waiting.
const base = crud({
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
  beforeCreate: () => ({ extraCols: ["seen_at"], extraVals: [new Date()] }),
  updateExtra: "seen_at = COALESCE(seen_at, now())",
});

// POST /api/visits/check-in — a returning patient arrives at reception.
async function checkIn(req, res, next) {
  try {
    const { patient_id, visit_type = "follow_up" } = req.body;
    if (!patient_id) return res.status(400).json({ error: "patient_id is required" });
    const error = validateScreening(req.body) || validateVitals(req.body);
    if (error) return res.status(400).json({ error });

    const visit = await withTransaction(async (client) => {
      const screening = SCREENING_FIELDS.map((f) => req.body[f]);
      const dmType = req.body.has_dm ? req.body.dm_type ?? null : null;
      const set = SCREENING_FIELDS.map((f, i) => `${f} = $${i + 1}`).join(", ");
      const updated = await client.query(
        `UPDATE patients SET ${set}, dm_type = $${screening.length + 1}
          WHERE id = $${screening.length + 2}`,
        [...screening, dmType, patient_id]
      );
      if (!updated.rowCount) throw httpError(404, "Patient not found");
      return createWaitingVisit(client, {
        patientId: patient_id,
        visitType: visit_type,
        vitals: req.body,
        userId: req.user.id,
      });
    });
    res.status(201).json(visit);
  } catch (e) {
    next(e);
  }
}

// POST /api/visits/:id/seen — the doctor has opened this arrival.
async function markSeen(req, res, next) {
  try {
    const { rows } = await query(
      "UPDATE visits SET seen_at = COALESCE(seen_at, now()) WHERE id = $1 RETURNING *",
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: "Not found" });
    res.json(rows[0]);
  } catch (e) {
    next(e);
  }
}

// GET /api/visits/:id/full — everything recorded against one visit.
async function full(req, res, next) {
  try {
    const id = req.params.id;
    const { rows } = await query(
      `SELECT v.*, u.full_name AS doctor_name
         FROM visits v LEFT JOIN users u ON u.id = v.doctor_id
        WHERE v.id = $1`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ error: "Not found" });

    const [vitals, diagnoses, prescriptions, surgeries, investigations] = await Promise.all([
      query("SELECT * FROM vitals WHERE visit_id = $1 ORDER BY recorded_at DESC", [id]),
      query("SELECT * FROM diagnoses WHERE visit_id = $1 ORDER BY created_at", [id]),
      query(
        `SELECT pr.*, COALESCE(json_agg(pi ORDER BY pi.id) FILTER (WHERE pi.id IS NOT NULL), '[]') AS items
           FROM prescriptions pr
           LEFT JOIN prescription_items pi ON pi.prescription_id = pr.id
          WHERE pr.visit_id = $1
          GROUP BY pr.id
          ORDER BY pr.prescribed_at`,
        [id]
      ),
      query(
        `${SURGERY_SELECT} WHERE s.decided_visit_id = $1 OR s.completed_visit_id = $1 ORDER BY a.scheduled_at`,
        [id]
      ),
      req.user.permissions.includes("labs.manage") ? investigationRows({ visit_id: id }) : [],
    ]);

    res.json({
      ...rows[0],
      vitals: vitals.rows,
      diagnoses: diagnoses.rows,
      prescriptions: prescriptions.rows,
      surgeries: surgeries.rows,
      investigations,
    });
  } catch (e) {
    next(e);
  }
}

export default { ...base, checkIn, markSeen, full };

import { query, withTransaction, httpError } from "../db.js";
import { clinicDoctorId } from "./intake.js";

// A surgery is an appointment of type 'surgery' plus a surgery_details row.

export const SURGERY_SELECT = `
  SELECT a.id, a.patient_id, a.scheduled_at, a.duration_min, a.status,
         s.procedure, s.side, s.hospital, s.anesthesia, s.admission_at, s.pre_op_notes,
         s.decided_visit_id, s.completed_visit_id,
         p.first_name, p.last_name, p.mrn, p.phone,
         p.has_allergies, p.has_htn, p.has_dm, p.dm_type, p.has_ihd
    FROM appointments a
    JOIN surgery_details s ON s.appointment_id = a.id
    JOIN patients p ON p.id = a.patient_id`;

const CLOSED = ["completed", "cancelled"];
const EDITABLE_STATUSES = ["scheduled", "confirmed", "checked_in"];
const DETAIL_FIELDS = ["procedure", "side", "hospital", "anesthesia", "admission_at", "pre_op_notes"];

function validate(s) {
  if (!s.scheduled_at || Number.isNaN(Date.parse(s.scheduled_at))) return "Date and time are required";
  if (!String(s.procedure ?? "").trim()) return "Procedure is required";
  const duration = Number(s.duration_min);
  if (!Number.isInteger(duration) || duration <= 0) return "Duration must be a whole number of minutes";
  return null;
}

async function fetchOne(db, id) {
  const { rows } = await db.query(`${SURGERY_SELECT} WHERE a.id = $1`, [id]);
  if (!rows.length) throw httpError(404, "Not found");
  return rows[0];
}

async function list(req, res, next) {
  try {
    const params = [];
    let where = "";
    if (req.query.patient_id) {
      params.push(req.query.patient_id);
      where = "WHERE a.patient_id = $1";
    }
    const { rows } = await query(`${SURGERY_SELECT} ${where} ORDER BY a.scheduled_at`, params);
    res.json(rows);
  } catch (e) {
    next(e);
  }
}

async function create(req, res, next) {
  try {
    const body = { duration_min: 60, ...req.body };
    if (!body.patient_id) return res.status(400).json({ error: "patient_id is required" });
    const error = validate(body);
    if (error) return res.status(400).json({ error });

    const surgery = await withTransaction(async (client) => {
      const doctorId = await clinicDoctorId(client);
      const { rows } = await client.query(
        `INSERT INTO appointments
           (patient_id, doctor_id, scheduled_at, duration_min, appointment_type, reason, created_by)
         VALUES ($1, $2, $3, $4, 'surgery', $5, $6) RETURNING id`,
        [body.patient_id, doctorId, body.scheduled_at, body.duration_min, body.procedure, req.user.id]
      );
      const cols = ["appointment_id", ...DETAIL_FIELDS, "decided_visit_id"];
      const vals = [rows[0].id, ...DETAIL_FIELDS.map((f) => body[f] || null), body.decided_visit_id || null];
      const ph = cols.map((_, i) => `$${i + 1}`).join(", ");
      await client.query(`INSERT INTO surgery_details (${cols.join(", ")}) VALUES (${ph})`, vals);
      return fetchOne(client, rows[0].id);
    });
    res.status(201).json(surgery);
  } catch (e) {
    next(e);
  }
}

// Reschedules or edits a surgery. Cancelling and completing have their own routes.
async function update(req, res, next) {
  try {
    const surgery = await withTransaction(async (client) => {
      const current = await fetchOne(client, req.params.id);
      if (CLOSED.includes(current.status)) throw httpError(409, "This surgery is already closed");

      const merged = { ...current, ...req.body };
      if (!EDITABLE_STATUSES.includes(merged.status)) throw httpError(400, "That status cannot be set here");
      const error = validate(merged);
      if (error) throw httpError(400, error);

      await client.query(
        `UPDATE appointments SET scheduled_at = $1, duration_min = $2, status = $3, reason = $4 WHERE id = $5`,
        [merged.scheduled_at, merged.duration_min, merged.status, merged.procedure, req.params.id]
      );
      const set = DETAIL_FIELDS.map((f, i) => `${f} = $${i + 1}`).join(", ");
      await client.query(
        `UPDATE surgery_details SET ${set} WHERE appointment_id = $${DETAIL_FIELDS.length + 1}`,
        [...DETAIL_FIELDS.map((f) => merged[f] || null), req.params.id]
      );
      return fetchOne(client, req.params.id);
    });
    res.json(surgery);
  } catch (e) {
    next(e);
  }
}

async function cancel(req, res, next) {
  try {
    const { rowCount } = await query(
      `UPDATE appointments SET status = 'cancelled'
        WHERE id = $1 AND appointment_type = 'surgery' AND status NOT IN ('completed','cancelled')`,
      [req.params.id]
    );
    if (!rowCount) throw httpError(409, "This surgery cannot be cancelled");
    res.json(await fetchOne({ query }, req.params.id));
  } catch (e) {
    next(e);
  }
}

// Completing a surgery records it on the timeline and in surgical history.
async function complete(req, res, next) {
  try {
    const surgery = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT a.*, s.procedure, s.side, s.hospital
           FROM appointments a JOIN surgery_details s ON s.appointment_id = a.id
          WHERE a.id = $1 FOR UPDATE OF a`,
        [req.params.id]
      );
      if (!rows.length) throw httpError(404, "Not found");
      const a = rows[0];
      if (CLOSED.includes(a.status)) throw httpError(409, "This surgery is already closed");

      const hasSide = a.side && a.side !== "Not applicable";
      const label = (hasSide ? `${a.procedure} (${a.side})` : a.procedure).slice(0, 200);

      const visit = await client.query(
        `INSERT INTO visits (patient_id, doctor_id, appointment_id, visit_date, visit_type, chief_complaint, seen_at)
         VALUES ($1, $2, $3, LEAST($4::timestamptz, now()), 'procedure', $5, now())
         RETURNING id`,
        [a.patient_id, a.doctor_id, a.id, a.scheduled_at, label]
      );
      await client.query(
        `INSERT INTO surgical_history (patient_id, procedure, performed_on, hospital)
         VALUES ($1, $2, (LEAST($3::timestamptz, now()) AT TIME ZONE 'Asia/Karachi')::date, $4)`,
        [a.patient_id, label, a.scheduled_at, a.hospital]
      );
      await client.query("UPDATE patients SET has_urological_intervention = TRUE WHERE id = $1", [a.patient_id]);
      await client.query("UPDATE appointments SET status = 'completed' WHERE id = $1", [a.id]);
      await client.query("UPDATE surgery_details SET completed_visit_id = $1 WHERE appointment_id = $2", [
        visit.rows[0].id,
        a.id,
      ]);
      return fetchOne(client, a.id);
    });
    res.json(surgery);
  } catch (e) {
    next(e);
  }
}

export default { list, create, update, cancel, complete };

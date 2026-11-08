import { query } from "../db.js";

// Returns only the metrics the current user is allowed to see. The assistant
// (patients only) gets patient counts; the doctor additionally gets clinical
// and lab metrics. Uses cheap COUNT/aggregate queries — no full-table fetches.
export async function summary(req, res, next) {
  try {
    const perms = req.user.permissions;
    const out = {};

    if (perms.includes("patients.read")) {
      const [{ count }] = (await query("SELECT count(*)::int FROM patients")).rows;
      out.patients = count;
      out.new_patients_30d = (
        await query("SELECT count(*)::int FROM patients WHERE created_at >= now() - interval '30 days'")
      ).rows[0].count;
      out.recent_patients = (
        await query(
          `SELECT id, mrn, first_name, last_name, gender, city, created_at
             FROM patients ORDER BY created_at DESC LIMIT 6`
        )
      ).rows;
      out.patients_by_gender = (
        await query(
          "SELECT COALESCE(gender, 'Unknown') AS gender, count(*)::int AS count FROM patients GROUP BY gender ORDER BY count DESC"
        )
      ).rows;
    }

    if (perms.includes("records.manage")) {
      out.visits_total = (await query("SELECT count(*)::int FROM visits")).rows[0].count;
      out.appointments_today = (
        await query(
          `SELECT count(*)::int FROM appointments
            WHERE (scheduled_at AT TIME ZONE 'Asia/Karachi')::date = (now() AT TIME ZONE 'Asia/Karachi')::date
              AND status NOT IN ('cancelled','no_show')`
        )
      ).rows[0].count;
      out.upcoming_appointments = (
        await query(
          `SELECT a.id, a.scheduled_at, a.status, a.reason,
                  p.first_name, p.last_name, p.mrn
             FROM appointments a
             JOIN patients p ON p.id = a.patient_id
            WHERE a.scheduled_at >= now()
              AND a.status NOT IN ('cancelled','no_show')
            ORDER BY a.scheduled_at ASC LIMIT 6`
        )
      ).rows;
    }

    if (perms.includes("labs.manage")) {
      out.pending_lab_orders = (
        await query("SELECT count(*)::int FROM lab_orders WHERE status IN ('pending','in_progress')")
      ).rows[0].count;
    }

    res.json(out);
  } catch (e) {
    next(e);
  }
}

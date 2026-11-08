import { query, withTransaction } from "../db.js";
import { crud } from "./crudFactory.js";
import { SCREENING_FIELDS, validateScreening, validateVitals, createWaitingVisit } from "./intake.js";

// Columns a client may set. mrn is DB-generated; registered_by comes from the
// authenticated user, never the request body.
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
  ...SCREENING_FIELDS,
  "dm_type",
];

const CNIC_PATTERN = /^\d{5}-\d{7}-\d$/;

function ageInYears(dob) {
  const [year, month, day] = dob.split("-").map(Number);
  const today = new Date();
  const hadBirthday =
    today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}

// CNIC is mandatory from 18, so date of birth has to be known for everyone.
function validatePatient(p) {
  const dob = String(p.date_of_birth ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(Date.parse(dob))) {
    return "Date of birth is required";
  }
  if (Date.parse(dob) > Date.now()) return "Date of birth cannot be in the future";
  if (p.cnic && !CNIC_PATTERN.test(p.cnic)) return "CNIC must look like 12345-1234567-1";
  if (!p.cnic && ageInYears(dob) >= 18) return "CNIC is required for patients aged 18 or over";
  return null;
}

// An empty CNIC must be NULL: UNIQUE would otherwise allow only one blank.
function normalize(body) {
  const out = { ...body };
  if (out.cnic === "") out.cnic = null;
  if (out.has_dm === false) out.dm_type = null;
  return out;
}

const base = crud({
  table: "patients",
  fields: PATIENT_FIELDS,
  required: ["first_name", "last_name"],
  validate: validatePatient,
});

// Waiting patients first, then everyone by their most recent activity.
async function list(req, res, next) {
  try {
    const clauses = [];
    const params = [];
    if (req.query.cnic) {
      params.push(req.query.cnic);
      clauses.push(`p.cnic = $${params.length}`);
    }
    if (req.query.search) {
      params.push(`%${req.query.search}%`);
      const i = params.length;
      const columns = ["first_name", "last_name", "email", "phone", "cnic", "mrn"];
      clauses.push("(" + columns.map((c) => `p.${c} ILIKE $${i}`).join(" OR ") + ")");
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const { rows } = await query(
      `SELECT p.*,
              w.id AS waiting_visit_id,
              w.visit_type AS waiting_visit_type,
              h.last_visit_at,
              COALESCE(h.seen_visits, 0) = 0 AS is_new_patient,
              GREATEST(p.created_at, h.last_visit_at) AS last_activity
         FROM patients p
         LEFT JOIN visits w ON w.patient_id = p.id AND w.seen_at IS NULL
         LEFT JOIN LATERAL (
              SELECT max(v.visit_date) AS last_visit_at,
                     count(*) FILTER (WHERE v.seen_at IS NOT NULL)::int AS seen_visits
                FROM visits v
               WHERE v.patient_id = p.id
         ) h ON true
         ${where}
        ORDER BY (w.id IS NOT NULL) DESC, last_activity DESC, p.id DESC`,
      params
    );
    res.json(rows);
  } catch (e) {
    next(e);
  }
}

// One patient plus their most recent weight/height/BMI.
async function get(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT p.*, (
              SELECT row_to_json(x) FROM (
                SELECT weight_kg, height_cm, bmi, recorded_at
                  FROM vitals
                 WHERE patient_id = p.id AND (weight_kg IS NOT NULL OR height_cm IS NOT NULL)
                 ORDER BY recorded_at DESC LIMIT 1
              ) x
            ) AS latest_vitals
         FROM patients p WHERE p.id = $1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: "Not found" });
    res.json(rows[0]);
  } catch (e) {
    next(e);
  }
}

// Registers a patient and puts them in the doctor's queue, all or nothing.
async function create(req, res, next) {
  try {
    const body = normalize(req.body);
    if (!body.first_name || !body.last_name) {
      return res.status(400).json({ error: "First and last name are required" });
    }
    const error = validatePatient(body) || validateScreening(body) || validateVitals(body);
    if (error) return res.status(400).json({ error });

    const patient = await withTransaction(async (client) => {
      const cols = [...PATIENT_FIELDS, "registered_by"];
      const vals = [...PATIENT_FIELDS.map((f) => body[f] ?? null), req.user.id];
      const ph = cols.map((_, i) => `$${i + 1}`).join(", ");
      const { rows } = await client.query(
        `INSERT INTO patients (${cols.join(", ")}) VALUES (${ph}) RETURNING *`,
        vals
      );
      const visit = await createWaitingVisit(client, {
        patientId: rows[0].id,
        visitType: "consultation",
        vitals: body,
        userId: req.user.id,
      });
      return { ...rows[0], waiting_visit_id: visit.id };
    });
    res.status(201).json(patient);
  } catch (e) {
    next(e);
  }
}

function update(req, res, next) {
  req.body = normalize(req.body);
  return base.update(req, res, next);
}

export default { ...base, list, get, create, update };

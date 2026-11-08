import { httpError } from "../db.js";

// Shared by patient registration and returning-patient check-in.

export const SCREENING_FIELDS = [
  "has_allergies",
  "has_htn",
  "has_dm",
  "has_ihd",
  "has_urological_intervention",
];

export function validateScreening(body) {
  for (const f of SCREENING_FIELDS) {
    if (typeof body[f] !== "boolean") return `${f} must be answered Yes or No`;
  }
  return null;
}

const toNumber = (v) => (v === undefined || v === null || v === "" ? null : Number(v));

export function validateVitals(body) {
  const weight = toNumber(body.weight_kg);
  const height = toNumber(body.height_cm);
  if (weight !== null && !(weight >= 1 && weight <= 400)) return "Weight must be between 1 and 400 kg";
  if (height !== null && !(height >= 30 && height <= 250)) return "Height must be between 30 and 250 cm";
  if (weight !== null && height !== null && weight / (height / 100) ** 2 > 200) {
    return "Check the weight and height: the BMI is not plausible";
  }
  return null;
}

// The clinic has one doctor, who is assigned every visit the assistant creates.
export async function clinicDoctorId(db) {
  const { rows } = await db.query(
    `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
      WHERE r.name = 'doctor' AND u.is_active ORDER BY u.id LIMIT 1`
  );
  if (!rows.length) throw httpError(400, "No active doctor account exists");
  return rows[0].id;
}

// Creates the visit (and its weight/height) that puts a patient in the queue.
export async function createWaitingVisit(client, { patientId, visitType, vitals, userId }) {
  const doctorId = await clinicDoctorId(client);
  const { rows } = await client.query(
    `INSERT INTO visits (patient_id, doctor_id, visit_type, checked_in_by)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [patientId, doctorId, visitType, userId]
  );
  const weight = toNumber(vitals.weight_kg);
  const height = toNumber(vitals.height_cm);
  if (weight !== null || height !== null) {
    await client.query(
      `INSERT INTO vitals (visit_id, patient_id, weight_kg, height_cm, recorded_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [rows[0].id, patientId, weight, height, userId]
    );
  }
  return rows[0];
}

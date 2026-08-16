import { pool } from "../db.js";
import { crud } from "./crudFactory.js";

// list/update/remove use the generic factory; create and get are custom because
// a prescription owns a list of prescription_items.
const base = crud({
  table: "prescriptions",
  fields: ["visit_id", "patient_id", "notes"],
  filters: ["visit_id", "patient_id"],
  orderBy: "prescribed_at DESC",
});

const ITEM_FIELDS = ["drug_name", "strength", "dosage", "frequency", "route", "duration", "instructions"];

// POST /api/prescriptions  { visit_id, patient_id, notes, items: [{drug_name,...}] }
async function create(req, res, next) {
  const { visit_id, patient_id, notes } = req.body;
  if (!visit_id || !patient_id) {
    return res.status(400).json({ error: "visit_id and patient_id are required" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const p = await client.query(
      `INSERT INTO prescriptions (visit_id, patient_id, prescribed_by, notes)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [visit_id, patient_id, req.user.id, notes ?? null]
    );
    const prescription = p.rows[0];

    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const saved = [];
    for (const it of items) {
      const vals = [prescription.id, ...ITEM_FIELDS.map((c) => it[c] ?? null)];
      const ph = vals.map((_, i) => `$${i + 1}`).join(", ");
      const r = await client.query(
        `INSERT INTO prescription_items (prescription_id, ${ITEM_FIELDS.join(", ")})
         VALUES (${ph}) RETURNING *`,
        vals
      );
      saved.push(r.rows[0]);
    }

    await client.query("COMMIT");
    res.status(201).json({ ...prescription, items: saved });
  } catch (e) {
    await client.query("ROLLBACK");
    next(e);
  } finally {
    client.release();
  }
}

// GET /api/prescriptions/:id -> prescription with its items
async function get(req, res, next) {
  try {
    const p = await pool.query("SELECT * FROM prescriptions WHERE id = $1", [req.params.id]);
    if (!p.rows.length) return res.status(404).json({ error: "Not found" });
    const items = await pool.query(
      "SELECT * FROM prescription_items WHERE prescription_id = $1 ORDER BY id",
      [req.params.id]
    );
    res.json({ ...p.rows[0], items: items.rows });
  } catch (e) {
    next(e);
  }
}

export default { ...base, create, get };

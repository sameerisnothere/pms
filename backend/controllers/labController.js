import { pool } from "../db.js";
import { crud } from "./crudFactory.js";

// --- Lab test catalog ---
export const tests = crud({
  table: "lab_tests",
  fields: [
    "code",
    "name",
    "category",
    "specimen_type",
    "unit",
    "reference_range_min",
    "reference_range_max",
    "reference_range_text",
    "price",
    "is_active",
  ],
  required: ["code", "name", "category"],
  filters: ["category", "is_active"],
  searchFields: ["code", "name"],
  orderBy: "name ASC",
});

// --- Lab orders (each owns a list of ordered tests) ---
const orderBase = crud({
  table: "lab_orders",
  fields: ["patient_id", "visit_id", "priority", "status", "notes"],
  filters: ["patient_id", "visit_id", "status"],
  orderBy: "order_date DESC",
});

// POST /api/lab/orders  { patient_id, visit_id, priority, notes, test_ids: [1,2,3] }
async function createOrder(req, res, next) {
  const { patient_id, visit_id, priority, notes } = req.body;
  if (!patient_id) return res.status(400).json({ error: "patient_id is required" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const o = await client.query(
      `INSERT INTO lab_orders (patient_id, visit_id, ordered_by, priority, notes)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [patient_id, visit_id ?? null, req.user.id, priority ?? "routine", notes ?? null]
    );
    const order = o.rows[0];

    const testIds = Array.isArray(req.body.test_ids) ? req.body.test_ids : [];
    const items = [];
    for (const tid of testIds) {
      const r = await client.query(
        "INSERT INTO lab_order_items (order_id, lab_test_id) VALUES ($1, $2) RETURNING *",
        [order.id, tid]
      );
      items.push(r.rows[0]);
    }

    await client.query("COMMIT");
    res.status(201).json({ ...order, items });
  } catch (e) {
    await client.query("ROLLBACK");
    next(e);
  } finally {
    client.release();
  }
}

// GET /api/lab/orders/:id -> order with items (joined to test names)
async function getOrder(req, res, next) {
  try {
    const o = await pool.query("SELECT * FROM lab_orders WHERE id = $1", [req.params.id]);
    if (!o.rows.length) return res.status(404).json({ error: "Not found" });
    const items = await pool.query(
      `SELECT i.*, t.code AS test_code, t.name AS test_name
         FROM lab_order_items i
         JOIN lab_tests t ON t.id = i.lab_test_id
        WHERE i.order_id = $1
        ORDER BY i.id`,
      [req.params.id]
    );
    res.json({ ...o.rows[0], items: items.rows });
  } catch (e) {
    next(e);
  }
}

export const orders = { ...orderBase, create: createOrder, get: getOrder };

// --- Lab results ---
export const results = crud({
  table: "lab_results",
  fields: [
    "order_item_id",
    "lab_test_id",
    "patient_id",
    "result_numeric",
    "result_text",
    "unit",
    "reference_range",
    "flag",
    "comments",
  ],
  required: ["order_item_id", "lab_test_id", "patient_id"],
  filters: ["patient_id", "lab_test_id", "order_item_id"],
  orderBy: "result_date DESC",
  beforeCreate: (req) => ({ extraCols: ["performed_by"], extraVals: [req.user.id] }),
});

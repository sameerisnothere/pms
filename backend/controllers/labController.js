import { randomBytes } from "node:crypto";
import { pool, query, withTransaction, httpError } from "../db.js";
import { crud } from "./crudFactory.js";

// --- Lab test catalog ---
export const tests = crud({
  table: "lab_tests",
  fields: [
    "code",
    "name",
    "category",
    "section",
    "specimen_type",
    "unit",
    "reference_range_min",
    "reference_range_max",
    "reference_range_text",
    "price",
    "is_active",
  ],
  required: ["code", "name", "category"],
  filters: ["category", "section", "is_active"],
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

// --- Investigations: one row per ordered test, with its result if there is one.
// A test belongs to the visit it was ordered at, even if the report comes later.
export async function investigationRows({ patient_id, visit_id }) {
  const clauses = ["i.status <> 'cancelled'"];
  const params = [];
  if (patient_id) {
    params.push(patient_id);
    clauses.push(`o.patient_id = $${params.length}`);
  }
  if (visit_id) {
    params.push(visit_id);
    clauses.push(`o.visit_id = $${params.length}`);
  }
  const { rows } = await query(
    `SELECT i.id AS item_id, i.status AS item_status, i.order_id,
            o.patient_id, o.visit_id, o.order_date, v.visit_date,
            t.id AS lab_test_id, t.name AS test_name, t.section,
            r.id AS result_id, r.result_numeric, r.result_text, r.unit,
            r.reference_range, r.flag, r.result_date, r.comments
       FROM lab_order_items i
       JOIN lab_orders o ON o.id = i.order_id
       JOIN lab_tests t ON t.id = i.lab_test_id
       LEFT JOIN visits v ON v.id = o.visit_id
       LEFT JOIN lab_results r ON r.order_item_id = i.id
      WHERE ${clauses.join(" AND ")}
      ORDER BY COALESCE(r.result_date, o.order_date) DESC, i.id DESC`,
    params
  );
  return rows;
}

function referenceRange(test) {
  const min = test.reference_range_min;
  const max = test.reference_range_max;
  if (min !== null && max !== null) return `${Number(min)}-${Number(max)}`;
  if (min !== null) return `>= ${Number(min)}`;
  if (max !== null) return `<= ${Number(max)}`;
  return test.reference_range_text;
}

function automaticFlag(test, value) {
  const min = test.reference_range_min;
  const max = test.reference_range_max;
  if (min === null && max === null) return null;
  if (min !== null && value < Number(min)) return "low";
  if (max !== null && value > Number(max)) return "high";
  return "normal";
}

// Saves a result for one ordered test and updates the order's progress.
async function saveResult(client, { item, test, patientId, body, userId }) {
  const raw = String(body.result ?? "").trim();
  if (!raw) throw httpError(400, "Enter a result");
  const isNumber = test.section === "lab" && /^-?\d+(\.\d+)?$/.test(raw);
  const value = isNumber ? Number(raw) : null;

  const { rows } = await client.query(
    `INSERT INTO lab_results
       (order_item_id, lab_test_id, patient_id, result_numeric, result_text, unit,
        reference_range, flag, performed_by, result_date, comments)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10::timestamptz, now()), $11)
     RETURNING *`,
    [
      item.id,
      test.id,
      patientId,
      value,
      isNumber ? null : raw,
      test.unit,
      referenceRange(test),
      body.flag || (isNumber ? automaticFlag(test, value) : null),
      userId,
      body.result_date || null,
      body.comments || null,
    ]
  );
  await client.query("UPDATE lab_order_items SET status = 'completed' WHERE id = $1", [item.id]);
  await client.query(
    `UPDATE lab_orders
        SET status = CASE WHEN EXISTS (
              SELECT 1 FROM lab_order_items WHERE order_id = $1 AND status = 'pending'
            ) THEN 'in_progress' ELSE 'completed' END
      WHERE id = $1`,
    [item.order_id]
  );
  return rows[0];
}

// A catalog test by id, or a test typed in by hand (reused if the name exists).
async function resolveTest(client, { lab_test_id, new_test }) {
  if (lab_test_id) {
    const { rows } = await client.query("SELECT * FROM lab_tests WHERE id = $1", [lab_test_id]);
    if (!rows.length) throw httpError(400, "That test does not exist");
    return rows[0];
  }
  const name = String(new_test?.name ?? "").trim();
  const section = new_test?.section;
  if (!name || !["lab", "radiology"].includes(section)) throw httpError(400, "Choose a test");

  const found = await client.query(
    "SELECT * FROM lab_tests WHERE lower(name) = lower($1) AND section = $2",
    [name, section]
  );
  if (found.rows.length) return found.rows[0];

  const created = await client.query(
    `INSERT INTO lab_tests (code, name, category, section)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [
      `C-${randomBytes(4).toString("hex").toUpperCase()}`,
      name,
      section === "radiology" ? "imaging" : "other",
      section,
    ]
  );
  return created.rows[0];
}

export const investigations = {
  async list(req, res, next) {
    try {
      const { patient_id, visit_id } = req.query;
      if (!patient_id && !visit_id) {
        return res.status(400).json({ error: "patient_id or visit_id is required" });
      }
      res.json(await investigationRows({ patient_id, visit_id }));
    } catch (e) {
      next(e);
    }
  },

  // POST /api/lab/investigations
  // { patient_id, visit_id, lab_test_id | new_test: {name, section},
  //   result?, flag?, comments?, result_date? }
  // Leave result out to record the test as ordered and awaiting a report.
  async create(req, res, next) {
    try {
      const { patient_id, visit_id, result } = req.body;
      if (!patient_id || !visit_id) {
        return res.status(400).json({ error: "patient_id and visit_id are required" });
      }
      const created = await withTransaction(async (client) => {
        const visit = await client.query("SELECT 1 FROM visits WHERE id = $1 AND patient_id = $2", [
          visit_id,
          patient_id,
        ]);
        if (!visit.rows.length) throw httpError(400, "That visit does not belong to this patient");

        const test = await resolveTest(client, req.body);
        const order = await client.query(
          "INSERT INTO lab_orders (patient_id, visit_id, ordered_by) VALUES ($1, $2, $3) RETURNING *",
          [patient_id, visit_id, req.user.id]
        );
        const items = await client.query(
          "INSERT INTO lab_order_items (order_id, lab_test_id) VALUES ($1, $2) RETURNING *",
          [order.rows[0].id, test.id]
        );
        const item = items.rows[0];
        if (String(result ?? "").trim()) {
          await saveResult(client, { item, test, patientId: patient_id, body: req.body, userId: req.user.id });
        }
        return item;
      });
      res.status(201).json(created);
    } catch (e) {
      next(e);
    }
  },

  // POST /api/lab/investigations/:itemId/result — the report for a pending test.
  async addResult(req, res, next) {
    try {
      const saved = await withTransaction(async (client) => {
        const { rows } = await client.query(
          `SELECT i.*, o.patient_id
             FROM lab_order_items i JOIN lab_orders o ON o.id = i.order_id
            WHERE i.id = $1 FOR UPDATE OF i`,
          [req.params.itemId]
        );
        if (!rows.length) throw httpError(404, "Not found");
        const item = rows[0];
        if (item.status !== "pending") throw httpError(409, "This test already has a result");
        const test = await client.query("SELECT * FROM lab_tests WHERE id = $1", [item.lab_test_id]);
        return saveResult(client, {
          item,
          test: test.rows[0],
          patientId: item.patient_id,
          body: req.body,
          userId: req.user.id,
        });
      });
      res.status(201).json(saved);
    } catch (e) {
      next(e);
    }
  },
};

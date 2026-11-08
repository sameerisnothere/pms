import { query } from "../db.js";

// Builds the five standard REST handlers (list/get/create/update/remove) for a
// table. `table`, `fields`, `filters`, `searchFields`, and `orderBy` are all
// server-defined config — never user input — so it is safe to interpolate them
// into SQL. Every value the client supplies is passed as a bound parameter.
//
// Options:
//   table        - table name
//   fields       - columns a client may set on create/update
//   required     - subset of fields that must be present on create
//   filters      - columns that can be filtered via ?col=value on list
//   searchFields - columns matched (ILIKE) by ?search=term on list
//   orderBy      - ORDER BY clause for list
//   beforeCreate - (req) => ({ extraCols, extraVals }) for server-set columns
//   afterCreate  - async (row) => void, runs after a successful insert
//   updateExtra  - extra server-defined SET clause applied on every update
//   validate     - (record) => error message or null, given the full record as
//                  it would be saved
export function crud({
  table,
  fields,
  required = [],
  filters = [],
  searchFields = [],
  orderBy = "created_at DESC",
  beforeCreate = null,
  afterCreate = null,
  updateExtra = null,
  validate = null,
}) {
  return {
    async list(req, res, next) {
      try {
        const clauses = [];
        const params = [];
        for (const f of filters) {
          if (req.query[f] !== undefined) {
            params.push(req.query[f]);
            clauses.push(`${f} = $${params.length}`);
          }
        }
        if (req.query.search && searchFields.length) {
          params.push(`%${req.query.search}%`);
          const i = params.length;
          clauses.push("(" + searchFields.map((f) => `${f} ILIKE $${i}`).join(" OR ") + ")");
        }
        const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
        const { rows } = await query(`SELECT * FROM ${table} ${where} ORDER BY ${orderBy}`, params);
        res.json(rows);
      } catch (e) {
        next(e);
      }
    },

    async get(req, res, next) {
      try {
        const { rows } = await query(`SELECT * FROM ${table} WHERE id = $1`, [req.params.id]);
        if (!rows.length) return res.status(404).json({ error: "Not found" });
        res.json(rows[0]);
      } catch (e) {
        next(e);
      }
    },

    async create(req, res, next) {
      try {
        for (const r of required) {
          const v = req.body[r];
          if (v === undefined || v === null || v === "") {
            return res.status(400).json({ error: `${r} is required` });
          }
        }
        let cols = [...fields];
        let vals = fields.map((f) => req.body[f] ?? null);
        if (beforeCreate) {
          const { extraCols = [], extraVals = [] } = beforeCreate(req) || {};
          cols = [...cols, ...extraCols];
          vals = [...vals, ...extraVals];
        }
        const ph = cols.map((_, i) => `$${i + 1}`).join(", ");
        const { rows } = await query(
          `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${ph}) RETURNING *`,
          vals
        );
        if (afterCreate) await afterCreate(rows[0]);
        res.status(201).json(rows[0]);
      } catch (e) {
        next(e);
      }
    },

    // Changes only the fields present in the body; anything omitted is kept.
    async update(req, res, next) {
      try {
        const present = fields.filter((f) => req.body[f] !== undefined);
        if (!present.length) return res.status(400).json({ error: "No fields to update" });
        for (const r of required) {
          if (present.includes(r) && (req.body[r] === null || req.body[r] === "")) {
            return res.status(400).json({ error: `${r} is required` });
          }
        }
        if (validate) {
          const existing = await query(`SELECT * FROM ${table} WHERE id = $1`, [req.params.id]);
          if (!existing.rows.length) return res.status(404).json({ error: "Not found" });
          const error = validate({ ...existing.rows[0], ...req.body });
          if (error) return res.status(400).json({ error });
        }
        const set = present.map((f, i) => `${f} = $${i + 1}`);
        if (updateExtra) set.push(updateExtra);
        const { rows } = await query(
          `UPDATE ${table} SET ${set.join(", ")} WHERE id = $${present.length + 1} RETURNING *`,
          [...present.map((f) => req.body[f]), req.params.id]
        );
        if (!rows.length) return res.status(404).json({ error: "Not found" });
        res.json(rows[0]);
      } catch (e) {
        next(e);
      }
    },

    async remove(req, res, next) {
      try {
        const { rowCount } = await query(`DELETE FROM ${table} WHERE id = $1`, [req.params.id]);
        if (!rowCount) return res.status(404).json({ error: "Not found" });
        res.status(204).send();
      } catch (e) {
        next(e);
      }
    },
  };
}

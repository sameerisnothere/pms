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
export function crud({
  table,
  fields,
  required = [],
  filters = [],
  searchFields = [],
  orderBy = "created_at DESC",
  beforeCreate = null,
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
        res.status(201).json(rows[0]);
      } catch (e) {
        next(e);
      }
    },

    async update(req, res, next) {
      try {
        const vals = fields.map((f) => req.body[f] ?? null);
        const set = fields.map((f, i) => `${f} = $${i + 1}`).join(", ");
        const { rows } = await query(
          `UPDATE ${table} SET ${set} WHERE id = $${fields.length + 1} RETURNING *`,
          [...vals, req.params.id]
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

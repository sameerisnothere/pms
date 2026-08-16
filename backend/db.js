import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

// A single shared connection pool for the whole app.
export const pool = new pg.Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT) || 5432,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
});

// Thin helper so routes can just call query(text, params).
export const query = (text, params) => pool.query(text, params);

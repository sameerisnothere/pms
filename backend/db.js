import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

// Return DATE columns as plain 'YYYY-MM-DD' strings. The default converts them
// to a JS Date at local midnight, which serializes to the previous day in UTC
// on a server east of Greenwich (Pakistan is UTC+5).
const DATE_OID = 1082;
pg.types.setTypeParser(DATE_OID, (value) => value);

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

// Runs fn(client) in a transaction: commits on return, rolls back on throw.
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

// An error the central handler returns to the client as-is.
export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { apiLimiter, authLimiter } from "./middleware/rateLimit.js";
import authRouter from "./routes/auth.js";
import patientsRouter from "./routes/patients.js";
import visitsRouter from "./routes/visits.js";
import appointmentsRouter from "./routes/appointments.js";
import historyRouter from "./routes/history.js";
import prescriptionsRouter from "./routes/prescriptions.js";
import labRouter from "./routes/lab.js";
import diagnosesRouter from "./routes/diagnoses.js";
import surgeriesRouter from "./routes/surgeries.js";
import dashboardRouter from "./routes/dashboard.js";
import { pool } from "./db.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Health check (not rate-limited)
app.get("/api/health", (req, res) => res.json({ status: "ok" }));

// Throttling: a general limiter for the whole API, plus a stricter one on login.
app.use("/api", apiLimiter);
app.use("/api/auth/login", authLimiter);

// Routes
app.use("/api/auth", authRouter);
app.use("/api/patients", patientsRouter);
app.use("/api/visits", visitsRouter);
app.use("/api/appointments", appointmentsRouter);
app.use("/api/history", historyRouter); // /allergies, /conditions, /surgical, /family
app.use("/api/prescriptions", prescriptionsRouter);
app.use("/api/lab", labRouter); // /tests, /orders, /results, /investigations
app.use("/api/diagnoses", diagnosesRouter);
app.use("/api/surgeries", surgeriesRouter);
app.use("/api/dashboard", dashboardRouter); // /summary

// Friendly messages for the unique constraints users can actually run into.
const UNIQUE_MESSAGES = {
  patients_cnic_key: "A patient with this CNIC is already registered",
  uq_visits_one_waiting: "This patient is already waiting to be seen",
};
// Postgres errors caused by bad input: invalid text/date/number, value too
// long or out of range, missing required value, bad reference, failed CHECK.
const BAD_INPUT_CODES = new Set(["22P02", "22007", "22008", "22003", "22001", "23502", "23503", "23514"]);

// Central error handler
app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  if (err.code === "23505") {
    return res.status(409).json({ error: UNIQUE_MESSAGES[err.constraint] || "That record already exists" });
  }
  if (BAD_INPUT_CODES.has(err.code)) {
    return res.status(400).json({ error: "One of the values entered is not valid" });
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

// Verify the DB connection on startup, then listen.
pool
  .query("SELECT 1")
  .then(() => {
    app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error("Failed to connect to PostgreSQL. Check your .env settings.");
    console.error(err.message);
    process.exit(1);
  });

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
app.use("/api/lab", labRouter); // /tests, /orders, /results
app.use("/api/dashboard", dashboardRouter); // /summary

// Central error handler
app.use((err, req, res, next) => {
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

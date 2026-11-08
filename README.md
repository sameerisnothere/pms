# Patient Management System (PMS)

A patient management web app for a urology practice (Pakistan).

- **Backend:** Node.js + Express, PostgreSQL (`pg`), JWT auth + RBAC
- **Frontend:** React 19 + Vite + **Mantine** UI (light/dark), React Router,
  TanStack Query, Mantine Charts
- **Features:** login, a role-aware **dashboard** (stats + charts), patient
  management with Pakistani demographics, reception intake with a waiting
  list for the doctor, per-patient clinical detail (history, visits,
  investigations), and a **surgery schedule**

### Clinic flow

1. The assistant enters a CNIC under **Add Patient**. A match offers **Check in**;
   no match opens registration (basic info, screening answers, weight, height).
2. Either way a visit is created with `seen_at` empty, which highlights the
   patient at the top of the doctor's list.
3. The doctor's first click opens a popup with the patient's info and allergy
   entry, and clears the highlight. Later clicks open the full record.
4. **Add new visit** fills in that same visit, so the timeline has one entry.

CNIC is required from age 18 and optional below it, so date of birth is required.

### Frontend architecture

```
frontend/src/
├── api/         client.js (fetch + JWT) and endpoints.js (grouped API calls)
├── auth/        AuthContext + ProtectedRoute
├── hooks/       queries.js — TanStack Query hooks (cache, loading, errors)
├── layout/      AppLayout — sidebar nav + header
├── pages/       Dashboard, Patients, PatientDetail, Appointments, Login (lazy-loaded)
├── components/  StatCard, PatientsTable, modals, ColorSchemeToggle
└── theme.js     Mantine brand theme (teal) + typography
```

Routes: `/` dashboard, `/patients`, `/patients/:id`, `/appointments`, `/surgeries`, `/login`.
Pages are code-split (`React.lazy`), so each ships as its own chunk. The sidebar
and dashboard adapt to the signed-in user's permissions (the assistant sees only
patient features).

```
pms/
├── backend/              Express API
│   ├── db/schema.sql       full schema — run in pgAdmin first
│   ├── db/seed.sql         roles, permissions, lab catalog, users
│   ├── middleware/         auth (JWT + RBAC) and rate limiting
│   ├── controllers/        request handlers (CRUD factory + per-resource)
│   ├── routes/             thin routers wiring controllers + permissions
│   ├── db.js               PostgreSQL connection pool
│   └── index.js            server entry point
├── frontend/            React + Vite app (login + patient UI)
└── .claude/agents/      AI dev-workflow agents
```

## 1. Set up the database (pgAdmin 4)

1. Open pgAdmin 4 and connect to your PostgreSQL server.
2. Right-click **Databases → Create → Database…**, name it `pms`, save.
3. Select the `pms` database, open the **Query Tool** (toolbar icon).
4. Run [backend/db/schema.sql](backend/db/schema.sql) first (paste → **F5**).
   - Creates all 21 tables (RBAC, patients, history, visits, labs, etc.), indexes, and triggers.
5. Then run [backend/db/seed.sql](backend/db/seed.sql).
   - Seeds the 2 roles, 10 permissions + role matrix, the 32-test urology catalog, two starter users, and sample patients.

> **Updating an existing database:** don't re-run `schema.sql`, because it drops
> every table. Run the files in [backend/db/migrations/](backend/db/migrations/)
> instead, in order, in the Query Tool. A fresh install doesn't need them.

> **Architecture overview (ER diagrams + role/permission matrix):**
> https://claude.ai/code/artifact/e9a87730-ef8f-474f-9ff7-6d93bdd1b8e2

### Roles & default logins (change these before real use)

| Role        | Email                    | Password       | Can do                                  |
|-------------|--------------------------|----------------|-----------------------------------------|
| `doctor`    | `doctor@clinic.local`    | `doctor123`    | Everything (your father — full access)  |
| `assistant` | `assistant@clinic.local` | `assistant123` | Add and view patients, check in, book surgeries |

Passwords are hashed with bcrypt via PostgreSQL's `pgcrypto` and verified by
`bcryptjs` on the Node side. **Change these defaults before real use** — either
edit them in pgAdmin or re-hash via the login flow.

## 2. Run the backend

```bash
cd backend
cp .env.example .env      # then edit .env with your Postgres password
npm install               # already done, safe to re-run
npm run dev               # starts API on http://localhost:5000
```

Edit `.env` so `PGPASSWORD` (and user/db if different) match your setup, and set
`JWT_SECRET` to a long random string.
On success you'll see `API running on http://localhost:5000`.
If the DB credentials are wrong, it prints a connection error and exits — fix `.env` and retry.

Quick check: `POST http://localhost:5000/api/auth/login` with the doctor login above
returns a token. `GET /api/patients` without that token returns `401`.

## 3. Run the frontend

In a **second terminal**:

```bash
cd frontend
npm install               # already done, safe to re-run
npm run dev               # starts app on http://localhost:5173
```

Open http://localhost:5173. You'll get a **login screen** — sign in with one of the
accounts above. The Vite dev server proxies `/api/*` calls to the backend on port
5000, so both must be running.

## Authentication & access control

- Login returns a **JWT** (stored in the browser) that is sent as
  `Authorization: Bearer <token>` on every request.
- Express middleware ([backend/middleware/auth.js](backend/middleware/auth.js))
  verifies the token and checks the required permission per route.
- The **assistant** can register, check in and book surgeries; Edit/Delete,
  clinical records, and cancelling or completing surgeries are hidden and also
  blocked server-side (`403`). The **doctor** sees everything.

## API reference

All routes except `/api/auth/login` and `/api/health` require
`Authorization: Bearer <token>`. Each row lists the permission the route needs.

**Auth**

| Method | Endpoint          | Permission    | Description                |
|--------|-------------------|---------------|----------------------------|
| POST   | `/api/auth/login` | —             | Log in → `{ token, user }` |
| GET    | `/api/auth/me`    | (valid token) | Current user + permissions |

**Patients** — fine-grained (assistant can create + read)

| Method | Endpoint            | Permission        | Description                                |
|--------|---------------------|-------------------|--------------------------------------------|
| GET    | `/api/patients`     | `patients.read`   | Waiting first, then most recent. `?search=`, `?cnic=` |
| GET    | `/api/patients/:id` | `patients.read`   | One patient plus latest weight/height/BMI  |
| POST   | `/api/patients`     | `patients.create` | Register and add to the waiting list       |
| PUT    | `/api/patients/:id` | `patients.update` | Update only the fields sent                |
| DELETE | `/api/patients/:id` | `patients.delete` | Delete a patient                           |

**Clinical** (doctor-only, `records.manage`) — full CRUD on each:

| Resource        | Base path                  | List filters (`?col=`)          |
|-----------------|----------------------------|---------------------------------|
| Visits          | `/api/visits`              | `patient_id`, `doctor_id`       |
| Appointments    | `/api/appointments`        | `patient_id`, `doctor_id`, `status` |
| Prescriptions*  | `/api/prescriptions`       | `patient_id`, `visit_id`        |
| Diagnoses       | `/api/diagnoses`           | `patient_id`, `visit_id`        |
| Allergies       | `/api/history/allergies`   | `patient_id`                    |
| Conditions      | `/api/history/conditions`  | `patient_id`                    |
| Surgical hx     | `/api/history/surgical`    | `patient_id`                    |
| Family hx       | `/api/history/family`      | `patient_id`                    |

**Visit workflow**

| Method | Endpoint                | Permission       | Description                       |
|--------|-------------------------|------------------|-----------------------------------|
| POST   | `/api/visits/check-in`  | `visits.checkin` | Add a returning patient to the waiting list |
| POST   | `/api/visits/:id/seen`  | `records.manage` | Doctor has opened this arrival    |
| GET    | `/api/visits/:id/full`  | `records.manage` | Everything recorded on one visit  |

**Surgeries**

| Method | Endpoint                     | Permission           | Description                   |
|--------|------------------------------|----------------------|-------------------------------|
| GET    | `/api/surgeries`             | `surgeries.schedule` | List, soonest first           |
| POST   | `/api/surgeries`             | `surgeries.schedule` | Book a surgery                |
| PUT    | `/api/surgeries/:id`         | `surgeries.schedule` | Reschedule, edit, or confirm  |
| POST   | `/api/surgeries/:id/cancel`  | `surgeries.cancel`   | Cancel (doctor only)          |
| POST   | `/api/surgeries/:id/complete`| `records.manage`     | Complete; adds a procedure visit and surgical history |

**Investigations** (doctor-only, `labs.manage`)

| Method | Endpoint                               | Description                                     |
|--------|----------------------------------------|-------------------------------------------------|
| GET    | `/api/lab/investigations`              | `?patient_id=` or `?visit_id=`, with results    |
| POST   | `/api/lab/investigations`              | Add a test to a visit, with or without a result |
| POST   | `/api/lab/investigations/:itemId/result` | Enter the report for a pending test           |

**Lab** (doctor-only, `labs.manage`) — full CRUD on each:

| Resource     | Base path          | Notes                                             |
|--------------|--------------------|---------------------------------------------------|
| Test catalog | `/api/lab/tests`   | `?category=`, `?section=`, `?search=`; 32 seeded tests |
| Orders*      | `/api/lab/orders`  | POST accepts `test_ids: [..]`; GET returns items  |
| Results      | `/api/lab/results` | `?patient_id=`, `?order_item_id=`                 |

\* Prescriptions and lab orders accept a nested `items` / `test_ids` array on
create and return the child rows (inserted in a single transaction).

**Other**:
- `GET /api/dashboard/summary` — permission-aware counts + recent lists for the dashboard
- `GET /api/health` (no auth)

## Rate limiting

- **All `/api/*`**: max 300 requests / 15 min per IP.
- **`/api/auth/login`**: max 10 **failed** attempts / 15 min per IP (successful
  logins don't count), returning `429` when exceeded. Configured in
  [backend/middleware/rateLimit.js](backend/middleware/rateLimit.js).

## Notes

- `.env` is git-ignored — never commit real credentials or `JWT_SECRET`.
- To add a staff member, insert a row in `users` with a bcrypt password hash and
  the desired `role_id` (see `seed.sql` for the `crypt(...)` pattern).
- To change patient fields, add a migration and update `backend/db/schema.sql`,
  the `PATIENT_FIELDS` array in `backend/controllers/patientsController.js`, and
  the form in `frontend/src/components/PatientFormModal.jsx`.

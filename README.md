# Patient Management System (PMS)

A patient management web app for a urology practice (Pakistan).

- **Backend:** Node.js + Express, PostgreSQL (`pg`), JWT auth + RBAC
- **Frontend:** React 19 + Vite + **Mantine** UI (light/dark), React Router,
  TanStack Query, Mantine Charts
- **Features:** login, a role-aware **dashboard** (stats + charts), patient
  management with Pakistani demographics, and per-patient clinical detail
  (history, visits, lab results)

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

Routes: `/` dashboard, `/patients`, `/patients/:id`, `/appointments`, `/login`.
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
   - Seeds the 2 roles, 7 permissions + role matrix, the 23-test urology lab catalog, two starter users, and sample patients.

> **Architecture overview (ER diagrams + role/permission matrix):**
> https://claude.ai/code/artifact/e9a87730-ef8f-474f-9ff7-6d93bdd1b8e2

### Roles & default logins (change these before real use)

| Role        | Email                    | Password       | Can do                                  |
|-------------|--------------------------|----------------|-----------------------------------------|
| `doctor`    | `doctor@clinic.local`    | `doctor123`    | Everything (your father — full access)  |
| `assistant` | `assistant@clinic.local` | `assistant123` | Add and view patients only              |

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
- The **assistant** sees only search + "Add Patient"; Edit/Delete buttons are
  hidden and also blocked server-side (`403`). The **doctor** sees everything.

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
| GET    | `/api/patients`     | `patients.read`   | List / `?search=` name·CNIC·MRN·phone      |
| GET    | `/api/patients/:id` | `patients.read`   | Get one patient                            |
| POST   | `/api/patients`     | `patients.create` | Create (needs `first_name`, `last_name`)   |
| PUT    | `/api/patients/:id` | `patients.update` | Update a patient                           |
| DELETE | `/api/patients/:id` | `patients.delete` | Delete a patient                           |

**Clinical** (doctor-only, `records.manage`) — full CRUD on each:

| Resource        | Base path                  | List filters (`?col=`)          |
|-----------------|----------------------------|---------------------------------|
| Visits          | `/api/visits`              | `patient_id`, `doctor_id`       |
| Appointments    | `/api/appointments`        | `patient_id`, `doctor_id`, `status` |
| Prescriptions*  | `/api/prescriptions`       | `patient_id`, `visit_id`        |
| Allergies       | `/api/history/allergies`   | `patient_id`                    |
| Conditions      | `/api/history/conditions`  | `patient_id`                    |
| Surgical hx     | `/api/history/surgical`    | `patient_id`                    |
| Family hx       | `/api/history/family`      | `patient_id`                    |

**Lab** (doctor-only, `labs.manage`) — full CRUD on each:

| Resource     | Base path          | Notes                                             |
|--------------|--------------------|---------------------------------------------------|
| Test catalog | `/api/lab/tests`   | `?category=`, `?search=`; 23 seeded urology tests |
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
- To change patient fields, update `backend/db/schema.sql`, the `FIELDS` array
  in `backend/routes/patients.js`, and the form in
  `frontend/src/components/PatientForm.jsx`.

# Patient Management System (PMS)

A patient management web app for a urology practice (Pakistan).

- **Backend:** Node.js + Express, PostgreSQL (`pg`), JWT auth + RBAC
- **Frontend:** React (JavaScript) + Vite
- **Features:** login, role-based access, patient records with Pakistani
  demographics, and a clinical/lab schema (history, visits, lab tests)

```
pms/
├── backend/              Express API
│   ├── db/schema.sql       full schema — run in pgAdmin first
│   ├── db/seed.sql         roles, permissions, lab catalog, users
│   ├── middleware/auth.js  JWT verify + RBAC permission checks
│   ├── routes/             auth + patients routes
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

All `/api/patients` routes require `Authorization: Bearer <token>`.

| Method | Endpoint              | Permission          | Description                     |
|--------|-----------------------|---------------------|---------------------------------|
| POST   | `/api/auth/login`     | —                   | Log in → `{ token, user }`      |
| GET    | `/api/auth/me`        | (valid token)       | Current user + permissions      |
| GET    | `/api/patients`       | `patients.read`     | List / `?search=` name·CNIC·MRN·phone |
| GET    | `/api/patients/:id`   | `patients.read`     | Get one patient                 |
| POST   | `/api/patients`       | `patients.create`   | Create (needs `first_name`, `last_name`) |
| PUT    | `/api/patients/:id`   | `patients.update`   | Update a patient                |
| DELETE | `/api/patients/:id`   | `patients.delete`   | Delete a patient                |
| GET    | `/api/health`         | —                   | Health check                    |

## Notes

- `.env` is git-ignored — never commit real credentials or `JWT_SECRET`.
- To add a staff member, insert a row in `users` with a bcrypt password hash and
  the desired `role_id` (see `seed.sql` for the `crypt(...)` pattern).
- To change patient fields, update `backend/db/schema.sql`, the `FIELDS` array
  in `backend/routes/patients.js`, and the form in
  `frontend/src/components/PatientForm.jsx`.

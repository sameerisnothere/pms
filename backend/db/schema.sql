-- ============================================================================
--  Patient Management System — Database Schema
--  Domain: Urology clinic (Pakistan)
--  DB: PostgreSQL
--
--  HOW TO RUN (pgAdmin 4):
--    1. Create a database named "pms".
--    2. Open the Query Tool on it.
--    3. Run this file (schema.sql) FIRST, then run seed.sql.
--
--  This script is re-runnable: it drops existing PMS tables and recreates them.
--  WARNING: dropping tables deletes their data. Only run on a fresh/dev DB.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- for crypt()/gen_salt() password hashing

-- ---------------------------------------------------------------------------
-- Clean slate (reverse dependency order via CASCADE)
-- ---------------------------------------------------------------------------
DROP TABLE IF EXISTS audit_log            CASCADE;
DROP TABLE IF EXISTS documents            CASCADE;
DROP TABLE IF EXISTS lab_results          CASCADE;
DROP TABLE IF EXISTS lab_order_items      CASCADE;
DROP TABLE IF EXISTS lab_orders           CASCADE;
DROP TABLE IF EXISTS lab_tests            CASCADE;
DROP TABLE IF EXISTS prescription_items   CASCADE;
DROP TABLE IF EXISTS prescriptions        CASCADE;
DROP TABLE IF EXISTS diagnoses            CASCADE;
DROP TABLE IF EXISTS vitals               CASCADE;
DROP TABLE IF EXISTS surgery_details      CASCADE;
DROP TABLE IF EXISTS visits               CASCADE;
DROP TABLE IF EXISTS appointments         CASCADE;
DROP TABLE IF EXISTS family_history       CASCADE;
DROP TABLE IF EXISTS surgical_history     CASCADE;
DROP TABLE IF EXISTS medical_conditions   CASCADE;
DROP TABLE IF EXISTS allergies            CASCADE;
DROP TABLE IF EXISTS patients             CASCADE;
DROP TABLE IF EXISTS role_permissions     CASCADE;
DROP TABLE IF EXISTS permissions          CASCADE;
DROP TABLE IF EXISTS users                CASCADE;
DROP TABLE IF EXISTS roles                CASCADE;

DROP SEQUENCE IF EXISTS patient_mrn_seq;

-- Keeps updated_at fresh on UPDATE (shared by several tables).
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ===========================================================================
-- 1. RBAC — roles, permissions, and the users who hold them
-- ===========================================================================

CREATE TABLE roles (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(40) NOT NULL UNIQUE,   -- admin, doctor, receptionist, nurse, lab_technician
    description TEXT
);

CREATE TABLE permissions (
    id          SERIAL PRIMARY KEY,
    code        VARCHAR(60) NOT NULL UNIQUE,   -- e.g. 'patients.create', 'lab.result.verify'
    description TEXT
);

-- Many-to-many: which permissions each role grants.
CREATE TABLE role_permissions (
    role_id       INTEGER NOT NULL REFERENCES roles(id)       ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- Staff accounts. One role per user (standard for a small clinic); the
-- role_permissions table is where the actual access rights live.
CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    full_name     VARCHAR(120) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,                 -- bcrypt (pgcrypto bf / bcryptjs compatible)
    role_id       INTEGER NOT NULL REFERENCES roles(id),
    phone         VARCHAR(30),
    specialization VARCHAR(120),                 -- e.g. 'Urologist' for doctor accounts
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    last_login    TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===========================================================================
-- 2. Patients (Pakistani demographic context)
-- ===========================================================================

CREATE SEQUENCE patient_mrn_seq START 1;

CREATE TABLE patients (
    id                     SERIAL PRIMARY KEY,
    -- Human-friendly Medical Record Number, e.g. MRN-000001
    mrn                    VARCHAR(20) NOT NULL UNIQUE
                             DEFAULT ('MRN-' || lpad(nextval('patient_mrn_seq')::text, 6, '0')),
    first_name             VARCHAR(100) NOT NULL,
    last_name              VARCHAR(100) NOT NULL,
    -- In Pakistan, records commonly note father's (or, for married women, husband's) name.
    guardian_name          VARCHAR(150),
    guardian_relation      VARCHAR(20) CHECK (guardian_relation IN ('Father','Husband','Mother','Guardian')),
    cnic                   VARCHAR(15) UNIQUE,      -- format 12345-1234567-1 (required by the API at 18+; nullable for minors)
    date_of_birth          DATE,
    gender                 VARCHAR(10) CHECK (gender IN ('Male','Female','Other')),
    marital_status         VARCHAR(15) CHECK (marital_status IN ('Single','Married','Divorced','Widowed')),
    phone                  VARCHAR(20),            -- 03XX-XXXXXXX
    alternate_phone        VARCHAR(20),
    email                  VARCHAR(255),
    address                TEXT,
    city                   VARCHAR(80),
    province               VARCHAR(40) CHECK (province IN (
                             'Punjab','Sindh','Khyber Pakhtunkhwa','Balochistan',
                             'Gilgit-Baltistan','Azad Jammu & Kashmir','Islamabad Capital Territory')),
    blood_group            VARCHAR(5),
    occupation             VARCHAR(100),
    emergency_contact_name VARCHAR(120),
    emergency_contact_phone VARCHAR(20),
    -- Screening answers. NULL = not asked yet, which is different from No.
    has_allergies          BOOLEAN,
    has_htn                BOOLEAN,
    has_dm                 BOOLEAN,
    dm_type                VARCHAR(10) CHECK (dm_type IN ('Type 1','Type 2')),
    has_ihd                BOOLEAN,
    has_urological_intervention BOOLEAN,
    registered_by          INTEGER REFERENCES users(id),
    created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===========================================================================
-- 3. Patient history (structured, one patient -> many rows each)
-- ===========================================================================

CREATE TABLE allergies (
    id          SERIAL PRIMARY KEY,
    patient_id  INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    allergen    VARCHAR(150) NOT NULL,
    reaction    VARCHAR(255),
    severity    VARCHAR(20) CHECK (severity IN ('Mild','Moderate','Severe')),
    noted_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Chronic / past medical conditions (diabetes, hypertension, CKD, etc.)
CREATE TABLE medical_conditions (
    id           SERIAL PRIMARY KEY,
    patient_id   INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    condition    VARCHAR(200) NOT NULL,
    since        DATE,
    status       VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active','resolved','chronic')),
    notes        TEXT
);

CREATE TABLE surgical_history (
    id           SERIAL PRIMARY KEY,
    patient_id   INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    procedure    VARCHAR(200) NOT NULL,
    performed_on DATE,
    hospital     VARCHAR(200),
    notes        TEXT
);

CREATE TABLE family_history (
    id           SERIAL PRIMARY KEY,
    patient_id   INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    relation     VARCHAR(40),          -- Father, Mother, Sibling...
    condition    VARCHAR(200) NOT NULL,
    notes        TEXT
);

-- ===========================================================================
-- 4. Appointments
-- ===========================================================================

CREATE TABLE appointments (
    id            SERIAL PRIMARY KEY,
    patient_id    INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id     INTEGER NOT NULL REFERENCES users(id),
    scheduled_at  TIMESTAMPTZ NOT NULL,
    appointment_type VARCHAR(20) NOT NULL DEFAULT 'consultation'
                    CHECK (appointment_type IN ('consultation','follow_up','surgery')),
    duration_min  INTEGER DEFAULT 15,
    status        VARCHAR(20) NOT NULL DEFAULT 'scheduled'
                    CHECK (status IN ('scheduled','confirmed','checked_in','completed','cancelled','no_show')),
    reason        TEXT,
    created_by    INTEGER REFERENCES users(id),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===========================================================================
-- 5. Encounters — visits, vitals, diagnoses
-- ===========================================================================

CREATE TABLE visits (
    id                       SERIAL PRIMARY KEY,
    patient_id               INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id                INTEGER NOT NULL REFERENCES users(id),
    appointment_id           INTEGER REFERENCES appointments(id),
    visit_date               TIMESTAMPTZ NOT NULL DEFAULT now(),
    visit_type               VARCHAR(20) DEFAULT 'consultation'
                               CHECK (visit_type IN ('consultation','follow_up','procedure','emergency')),
    chief_complaint          TEXT,
    history_present_illness   TEXT,
    examination_findings     TEXT,
    treatment_plan           TEXT,
    follow_up_date           DATE,
    seen_at                  TIMESTAMPTZ,            -- NULL = waiting for the doctor
    checked_in_by            INTEGER REFERENCES users(id),
    created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Surgery-only details for appointments with appointment_type = 'surgery'.
CREATE TABLE surgery_details (
    appointment_id     INTEGER PRIMARY KEY REFERENCES appointments(id) ON DELETE CASCADE,
    procedure          VARCHAR(200) NOT NULL,
    side               VARCHAR(15) CHECK (side IN ('Left','Right','Bilateral','Not applicable')),
    hospital           VARCHAR(200),
    anesthesia         VARCHAR(15) CHECK (anesthesia IN ('General','Spinal','Local','Sedation')),
    admission_at       TIMESTAMPTZ,
    pre_op_notes       TEXT,
    decided_visit_id   INTEGER REFERENCES visits(id) ON DELETE SET NULL,
    completed_visit_id INTEGER REFERENCES visits(id) ON DELETE SET NULL
);

CREATE TABLE vitals (
    id                SERIAL PRIMARY KEY,
    visit_id          INTEGER REFERENCES visits(id) ON DELETE CASCADE,
    patient_id        INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    systolic_bp       INTEGER,
    diastolic_bp      INTEGER,
    pulse             INTEGER,
    temperature_c     NUMERIC(4,1),
    respiratory_rate  INTEGER,
    spo2              INTEGER,
    weight_kg         NUMERIC(5,2),
    height_cm         NUMERIC(5,2),
    -- Auto-computed BMI; null-safe (null if weight/height missing).
    bmi               NUMERIC(5,2) GENERATED ALWAYS AS
                        (CASE WHEN height_cm > 0 THEN weight_kg / ((height_cm/100)*(height_cm/100)) END) STORED,
    recorded_by       INTEGER REFERENCES users(id),
    recorded_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE diagnoses (
    id             SERIAL PRIMARY KEY,
    visit_id       INTEGER NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    patient_id     INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    icd10_code     VARCHAR(10),                 -- optional ICD-10 (e.g. N40 = BPH)
    description    VARCHAR(300) NOT NULL,       -- e.g. 'Benign prostatic hyperplasia'
    diagnosis_type VARCHAR(15) DEFAULT 'final' CHECK (diagnosis_type IN ('provisional','final')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===========================================================================
-- 6. Prescriptions
-- ===========================================================================

CREATE TABLE prescriptions (
    id            SERIAL PRIMARY KEY,
    visit_id      INTEGER NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    patient_id    INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    prescribed_by INTEGER NOT NULL REFERENCES users(id),
    prescribed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    notes         TEXT
);

CREATE TABLE prescription_items (
    id              SERIAL PRIMARY KEY,
    prescription_id INTEGER NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
    drug_name       VARCHAR(200) NOT NULL,
    strength        VARCHAR(60),        -- '0.4 mg'
    dosage          VARCHAR(60),        -- '1 tablet'
    frequency       VARCHAR(60),        -- 'once daily at night'
    route           VARCHAR(40),        -- 'oral'
    duration        VARCHAR(60),        -- '30 days'
    instructions    TEXT
);

-- ===========================================================================
-- 7. Laboratory — catalog, orders, results
-- ===========================================================================

-- Master list of tests the clinic can order (seeded with urology-relevant tests).
CREATE TABLE lab_tests (
    id                   SERIAL PRIMARY KEY,
    code                 VARCHAR(20) NOT NULL UNIQUE,
    name                 VARCHAR(150) NOT NULL,
    category             VARCHAR(40) NOT NULL,   -- urinalysis, biochemistry, hematology, microbiology, tumor_marker, imaging, urodynamics, pathology
    section              VARCHAR(12) NOT NULL DEFAULT 'lab' CHECK (section IN ('lab','radiology')),
    specimen_type        VARCHAR(30),            -- urine, blood, tissue, n/a
    unit                 VARCHAR(30),
    reference_range_min   NUMERIC,
    reference_range_max   NUMERIC,
    reference_range_text  VARCHAR(120),          -- for non-numeric results (e.g. 'Negative')
    price                NUMERIC(10,2),          -- PKR
    is_active            BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE lab_orders (
    id          SERIAL PRIMARY KEY,
    patient_id  INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    visit_id    INTEGER REFERENCES visits(id) ON DELETE SET NULL,
    ordered_by  INTEGER NOT NULL REFERENCES users(id),
    order_date  TIMESTAMPTZ NOT NULL DEFAULT now(),
    priority    VARCHAR(10) DEFAULT 'routine' CHECK (priority IN ('routine','urgent','stat')),
    status      VARCHAR(15) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','in_progress','completed','cancelled')),
    notes       TEXT,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One order can include several tests.
CREATE TABLE lab_order_items (
    id           SERIAL PRIMARY KEY,
    order_id     INTEGER NOT NULL REFERENCES lab_orders(id) ON DELETE CASCADE,
    lab_test_id  INTEGER NOT NULL REFERENCES lab_tests(id),
    status       VARCHAR(15) NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending','completed','cancelled'))
);

CREATE TABLE lab_results (
    id              SERIAL PRIMARY KEY,
    order_item_id   INTEGER NOT NULL UNIQUE REFERENCES lab_order_items(id) ON DELETE CASCADE,
    lab_test_id     INTEGER NOT NULL REFERENCES lab_tests(id),
    patient_id      INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    result_numeric  NUMERIC,                 -- when the result is a number
    result_text     TEXT,                    -- free-text / qualitative results
    unit            VARCHAR(30),
    reference_range VARCHAR(120),
    flag            VARCHAR(10) CHECK (flag IN ('normal','high','low','abnormal','critical')),
    performed_by    INTEGER REFERENCES users(id),   -- lab technician
    verified_by     INTEGER REFERENCES users(id),   -- doctor sign-off
    result_date     TIMESTAMPTZ NOT NULL DEFAULT now(),
    comments        TEXT
);

-- ===========================================================================
-- 8. Documents (scanned reports, imaging films, consent forms)
-- ===========================================================================

CREATE TABLE documents (
    id             SERIAL PRIMARY KEY,
    patient_id     INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    visit_id       INTEGER REFERENCES visits(id) ON DELETE SET NULL,
    lab_result_id  INTEGER REFERENCES lab_results(id) ON DELETE SET NULL,
    doc_type       VARCHAR(30) CHECK (doc_type IN ('lab_report','imaging','prescription','consent','other')),
    file_name      VARCHAR(255) NOT NULL,
    file_path      TEXT NOT NULL,
    mime_type      VARCHAR(100),
    file_size      BIGINT,
    uploaded_by    INTEGER REFERENCES users(id),
    uploaded_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===========================================================================
-- 9. Audit log (who did what — supports RBAC accountability)
-- ===========================================================================

CREATE TABLE audit_log (
    id          BIGSERIAL PRIMARY KEY,
    user_id     INTEGER REFERENCES users(id),
    action      VARCHAR(60) NOT NULL,       -- 'login', 'patient.create', 'lab.result.verify', ...
    entity_type VARCHAR(40),
    entity_id   INTEGER,
    details     JSONB,
    ip_address  VARCHAR(45),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===========================================================================
-- Indexes
-- ===========================================================================

CREATE INDEX idx_patients_name       ON patients (last_name, first_name);
CREATE INDEX idx_patients_cnic       ON patients (cnic);
CREATE INDEX idx_patients_phone      ON patients (phone);
CREATE INDEX idx_allergies_patient   ON allergies (patient_id);
CREATE INDEX idx_conditions_patient  ON medical_conditions (patient_id);
CREATE INDEX idx_visits_patient      ON visits (patient_id);
CREATE INDEX idx_visits_doctor       ON visits (doctor_id);
CREATE INDEX idx_visits_date         ON visits (visit_date);
CREATE UNIQUE INDEX uq_visits_one_waiting ON visits (patient_id) WHERE seen_at IS NULL;
CREATE INDEX idx_appointments_type   ON appointments (appointment_type, scheduled_at);
CREATE INDEX idx_vitals_patient      ON vitals (patient_id);
CREATE INDEX idx_diagnoses_patient   ON diagnoses (patient_id);
CREATE INDEX idx_prescriptions_visit ON prescriptions (visit_id);
CREATE INDEX idx_lab_orders_patient  ON lab_orders (patient_id);
CREATE INDEX idx_lab_orders_status   ON lab_orders (status);
CREATE INDEX idx_lab_results_patient ON lab_results (patient_id);
CREATE INDEX idx_lab_results_test    ON lab_results (lab_test_id);
CREATE INDEX idx_appointments_doctor ON appointments (doctor_id, scheduled_at);
CREATE INDEX idx_appointments_patient ON appointments (patient_id);
CREATE INDEX idx_documents_patient   ON documents (patient_id);
CREATE INDEX idx_audit_user          ON audit_log (user_id);
CREATE INDEX idx_audit_created       ON audit_log (created_at);

-- ===========================================================================
-- updated_at triggers
-- ===========================================================================

CREATE TRIGGER trg_users_updated     BEFORE UPDATE ON users      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_patients_updated  BEFORE UPDATE ON patients   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_visits_updated    BEFORE UPDATE ON visits     FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_laborders_updated BEFORE UPDATE ON lab_orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

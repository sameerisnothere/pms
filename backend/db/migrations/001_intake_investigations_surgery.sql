-- ============================================================================
--  Migration 001 — patient intake, investigations, surgery scheduling
--
--  Run this ONCE in the pgAdmin Query Tool on an existing database.
--  It only adds to what is there and keeps all data. Do NOT re-run schema.sql
--  on a database with real patients: schema.sql drops every table.
--  A fresh install does not need this file (schema.sql + seed.sql include it).
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Screening answers. NULL means "not asked yet", which is different from No.
-- ---------------------------------------------------------------------------
ALTER TABLE patients
    ADD COLUMN IF NOT EXISTS has_allergies               BOOLEAN,
    ADD COLUMN IF NOT EXISTS has_htn                     BOOLEAN,
    ADD COLUMN IF NOT EXISTS has_dm                      BOOLEAN,
    ADD COLUMN IF NOT EXISTS dm_type                     VARCHAR(10),
    ADD COLUMN IF NOT EXISTS has_ihd                     BOOLEAN,
    ADD COLUMN IF NOT EXISTS has_urological_intervention BOOLEAN;

ALTER TABLE patients DROP CONSTRAINT IF EXISTS patients_dm_type_check;
ALTER TABLE patients ADD CONSTRAINT patients_dm_type_check
    CHECK (dm_type IN ('Type 1','Type 2'));

-- ---------------------------------------------------------------------------
-- Arrivals. A visit with seen_at IS NULL is waiting for the doctor.
-- ---------------------------------------------------------------------------
ALTER TABLE visits
    ADD COLUMN IF NOT EXISTS seen_at       TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS checked_in_by INTEGER REFERENCES users(id);

-- Visits that already exist have been seen; they must not all light up.
UPDATE visits SET seen_at = created_at WHERE seen_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_visits_one_waiting
    ON visits (patient_id) WHERE seen_at IS NULL;

-- ---------------------------------------------------------------------------
-- Investigations: each catalog test sits under Radiology or Lab.
-- ---------------------------------------------------------------------------
ALTER TABLE lab_tests
    ADD COLUMN IF NOT EXISTS section VARCHAR(12) NOT NULL DEFAULT 'lab';

ALTER TABLE lab_tests DROP CONSTRAINT IF EXISTS lab_tests_section_check;
ALTER TABLE lab_tests ADD CONSTRAINT lab_tests_section_check
    CHECK (section IN ('lab','radiology'));

UPDATE lab_tests SET section = 'radiology' WHERE category = 'imaging';

INSERT INTO lab_tests (code, name, category, section, specimen_type, reference_range_text) VALUES
    ('XR-KUB',  'X-ray KUB',                      'imaging', 'radiology', 'n/a', 'Radiologist report'),
    ('IVU',     'Intravenous Urogram (IVU)',      'imaging', 'radiology', 'n/a', 'Radiologist report'),
    ('MCUG',    'Micturating Cystourethrogram',   'imaging', 'radiology', 'n/a', 'Radiologist report'),
    ('RGU',     'Retrograde Urethrogram',         'imaging', 'radiology', 'n/a', 'Radiologist report'),
    ('CT-URO',  'CT Urography',                   'imaging', 'radiology', 'n/a', 'Radiologist report'),
    ('MRI-PEL', 'MRI Pelvis',                     'imaging', 'radiology', 'n/a', 'Radiologist report'),
    ('TRUS',    'Transrectal Ultrasound',         'imaging', 'radiology', 'n/a', 'Radiologist report'),
    ('DTPA',    'DTPA Renal Scan',                'imaging', 'radiology', 'n/a', 'Radiologist report'),
    ('DMSA',    'DMSA Renal Scan',                'imaging', 'radiology', 'n/a', 'Radiologist report')
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Surgery scheduling: a surgery is an appointment with extra details.
-- ---------------------------------------------------------------------------
ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS appointment_type VARCHAR(20) NOT NULL DEFAULT 'consultation';

ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_appointment_type_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_appointment_type_check
    CHECK (appointment_type IN ('consultation','follow_up','surgery'));

CREATE TABLE IF NOT EXISTS surgery_details (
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

CREATE INDEX IF NOT EXISTS idx_appointments_type ON appointments (appointment_type, scheduled_at);

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------
INSERT INTO permissions (code, description) VALUES
    ('visits.checkin',     'Check patients in so they wait for the doctor'),
    ('surgeries.schedule', 'Book and reschedule surgeries'),
    ('surgeries.cancel',   'Cancel surgeries')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'doctor'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'visits.checkin','surgeries.schedule'
) WHERE r.name = 'assistant'
ON CONFLICT DO NOTHING;

COMMIT;

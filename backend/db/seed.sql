-- ============================================================================
--  PMS seed data — run AFTER schema.sql (pgAdmin Query Tool)
--  Seeds: roles, permissions, role->permission matrix, urology lab catalog,
--         starter admin + doctor accounts, and a couple of sample patients.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Roles  (kept deliberately simple: two roles)
--   doctor    -> the urologist; full access to everything
--   assistant -> junior staff; can add and view patients only
-- ---------------------------------------------------------------------------
INSERT INTO roles (name, description) VALUES
    ('doctor',    'The urologist; full access to all patient and clinical records'),
    ('assistant', 'Junior assistant; can add and view patients only')
ON CONFLICT (name) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------
INSERT INTO permissions (code, description) VALUES
    ('patients.create', 'Register new patients'),
    ('patients.read',   'View patient records'),
    ('patients.update', 'Edit patient demographics'),
    ('patients.delete', 'Delete patient records'),
    ('records.manage',  'Manage clinical records (history, visits, vitals, prescriptions)'),
    ('labs.manage',     'Manage lab orders and results'),
    ('users.manage',    'Manage staff accounts'),
    ('visits.checkin',     'Check patients in so they wait for the doctor'),
    ('surgeries.schedule', 'Book and reschedule surgeries'),
    ('surgeries.cancel',   'Cancel surgeries')
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Role -> Permission matrix
-- ---------------------------------------------------------------------------

-- doctor: everything
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'doctor'
ON CONFLICT DO NOTHING;

-- assistant: add + view patients, check them in, book surgeries
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'patients.create','patients.read','visits.checkin','surgeries.schedule'
) WHERE r.name = 'assistant'
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- Starter user accounts
--   Passwords are hashed with bcrypt via pgcrypto (bcryptjs-compatible).
--   DEFAULT LOGINS (change immediately in production):
--     doctor@clinic.local    / doctor123     (your father — full access)
--     assistant@clinic.local / assistant123  (junior — add/view patients)
-- ---------------------------------------------------------------------------
INSERT INTO users (full_name, email, password_hash, role_id, specialization) VALUES
    ('Dr. (Urologist)', 'doctor@clinic.local',
        crypt('doctor123', gen_salt('bf')),
        (SELECT id FROM roles WHERE name = 'doctor'), 'Urologist'),
    ('Clinic Assistant', 'assistant@clinic.local',
        crypt('assistant123', gen_salt('bf')),
        (SELECT id FROM roles WHERE name = 'assistant'), NULL)
ON CONFLICT (email) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Urology-focused lab test catalog
-- ---------------------------------------------------------------------------
INSERT INTO lab_tests (code, name, category, specimen_type, unit, reference_range_min, reference_range_max, reference_range_text, price) VALUES
    -- Urinalysis / microbiology
    ('URINE-RE',  'Urine Complete / Routine Examination', 'urinalysis',   'urine',  NULL, NULL, NULL, 'See report',        500),
    ('URINE-CS',  'Urine Culture & Sensitivity',          'microbiology', 'urine',  NULL, NULL, NULL, 'No growth',        1200),
    ('URINE-CYT', 'Urine Cytology',                       'pathology',    'urine',  NULL, NULL, NULL, 'Negative for malignancy', 2500),
    -- Tumor markers
    ('PSA-T',     'Prostate Specific Antigen (Total)',    'tumor_marker', 'blood',  'ng/mL', 0,   4,    NULL,             1800),
    ('PSA-F',     'Free PSA',                             'tumor_marker', 'blood',  'ng/mL', NULL, NULL, 'Ratio dependent', 2200),
    -- Renal / biochemistry
    ('CREAT',     'Serum Creatinine',                     'biochemistry', 'blood',  'mg/dL', 0.7, 1.3,  NULL,              400),
    ('UREA',      'Blood Urea',                           'biochemistry', 'blood',  'mg/dL', 15,  40,   NULL,              400),
    ('EGFR',      'Estimated GFR',                        'biochemistry', 'blood',  'mL/min/1.73m2', 90, NULL, '>=90 normal', 500),
    ('ELEC',      'Serum Electrolytes (Na/K/Cl)',         'biochemistry', 'blood',  NULL, NULL, NULL, 'See report',        900),
    ('URIC',      'Serum Uric Acid',                      'biochemistry', 'blood',  'mg/dL', 3.5, 7.2,  NULL,              450),
    ('CA-SERUM',  'Serum Calcium',                        'biochemistry', 'blood',  'mg/dL', 8.5, 10.5, NULL,              450),
    ('24U-CA',    '24-hour Urinary Calcium',              'biochemistry', 'urine',  'mg/24h', 100, 300, NULL,             1500),
    ('STONE-AN',  'Kidney Stone Analysis',                'pathology',    'tissue', NULL, NULL, NULL, 'Composition report', 3500),
    -- Endocrine
    ('TESTO',     'Serum Testosterone (Total)',           'biochemistry', 'blood',  'ng/dL', 300, 1000, NULL,            1600),
    -- Hematology / metabolic
    ('CBC',       'Complete Blood Count',                 'hematology',   'blood',  NULL, NULL, NULL, 'See report',        600),
    ('RBS',       'Random Blood Sugar',                   'biochemistry', 'blood',  'mg/dL', 70,  140,  NULL,              200),
    ('HBA1C',     'HbA1c',                                'biochemistry', 'blood',  '%',    4.0, 5.6,  NULL,              1200),
    -- Male fertility
    ('SEMEN',     'Semen Analysis',                       'pathology',    'tissue', NULL, NULL, NULL, 'WHO reference',    1500),
    -- Imaging / urodynamics
    ('US-KUB',    'Ultrasound KUB (Kidney/Ureter/Bladder)','imaging',     'n/a',    NULL, NULL, NULL, 'Radiologist report', 2000),
    ('CT-KUB',    'CT KUB (non-contrast)',                'imaging',      'n/a',    NULL, NULL, NULL, 'Radiologist report', 8000),
    ('UROFLOW',   'Uroflowmetry',                         'urodynamics',  'n/a',    'mL/s', 15, NULL, 'Qmax >15 normal',  2500),
    ('PVR',       'Post-void Residual Volume',            'urodynamics',  'n/a',    'mL',   0,  50,   NULL,               1500),
    ('PROST-BX',  'Prostate Biopsy Histopathology',       'pathology',    'tissue', NULL, NULL, NULL, 'Gleason score report', 6000)
ON CONFLICT (code) DO NOTHING;

-- Further imaging studies, then file every imaging test under Radiology.
INSERT INTO lab_tests (code, name, category, specimen_type, reference_range_text) VALUES
    ('XR-KUB',  'X-ray KUB',                    'imaging', 'n/a', 'Radiologist report'),
    ('IVU',     'Intravenous Urogram (IVU)',    'imaging', 'n/a', 'Radiologist report'),
    ('MCUG',    'Micturating Cystourethrogram', 'imaging', 'n/a', 'Radiologist report'),
    ('RGU',     'Retrograde Urethrogram',       'imaging', 'n/a', 'Radiologist report'),
    ('CT-URO',  'CT Urography',                 'imaging', 'n/a', 'Radiologist report'),
    ('MRI-PEL', 'MRI Pelvis',                   'imaging', 'n/a', 'Radiologist report'),
    ('TRUS',    'Transrectal Ultrasound',       'imaging', 'n/a', 'Radiologist report'),
    ('DTPA',    'DTPA Renal Scan',              'imaging', 'n/a', 'Radiologist report'),
    ('DMSA',    'DMSA Renal Scan',              'imaging', 'n/a', 'Radiologist report')
ON CONFLICT (code) DO NOTHING;

UPDATE lab_tests SET section = 'radiology' WHERE category = 'imaging';

-- ---------------------------------------------------------------------------
-- Sample patients (so the app isn't empty on first run)
-- ---------------------------------------------------------------------------
INSERT INTO patients (first_name, last_name, guardian_name, guardian_relation, cnic, date_of_birth, gender, marital_status, phone, city, province, blood_group, occupation, registered_by)
VALUES
    ('Muhammad', 'Aslam', 'Abdul Rahman', 'Father', '35202-1234567-1', '1958-06-15', 'Male', 'Married', '0300-1234567', 'Lahore', 'Punjab', 'B+', 'Retired', (SELECT id FROM users WHERE email='doctor@clinic.local')),
    ('Fatima',   'Bibi',  'Nasir Ahmed',  'Husband','35202-7654321-2', '1972-02-20', 'Female', 'Married', '0321-7654321', 'Faisalabad', 'Punjab', 'O+', 'Homemaker', (SELECT id FROM users WHERE email='doctor@clinic.local'))
ON CONFLICT (cnic) DO NOTHING;

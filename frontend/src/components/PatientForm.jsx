import { useState } from "react";

const EMPTY = {
  first_name: "",
  last_name: "",
  guardian_name: "",
  guardian_relation: "",
  cnic: "",
  date_of_birth: "",
  gender: "",
  marital_status: "",
  phone: "",
  alternate_phone: "",
  email: "",
  address: "",
  city: "",
  province: "",
  blood_group: "",
  occupation: "",
  emergency_contact_name: "",
  emergency_contact_phone: "",
};

const PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Gilgit-Baltistan",
  "Azad Jammu & Kashmir",
  "Islamabad Capital Territory",
];

// The DB returns date_of_birth as an ISO timestamp; the <input type="date">
// needs YYYY-MM-DD, so trim it when populating the form for editing.
function toFormState(patient) {
  if (!patient) return EMPTY;
  return {
    ...EMPTY,
    ...patient,
    date_of_birth: patient.date_of_birth ? patient.date_of_birth.slice(0, 10) : "",
  };
}

export default function PatientForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(() => toFormState(initial));

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function submit(e) {
    e.preventDefault();
    // Convert empty strings to null so we don't store "" in the DB.
    const cleaned = Object.fromEntries(
      Object.entries(form).map(([k, v]) => [k, v === "" ? null : v])
    );
    onSave(cleaned);
  }

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{initial ? "Edit Patient" : "Add Patient"}</h2>
        {initial?.mrn && <p className="muted">MRN: {initial.mrn}</p>}
        <form onSubmit={submit}>
          <div className="grid">
            <label>
              First name *
              <input
                required
                value={form.first_name}
                onChange={(e) => update("first_name", e.target.value)}
              />
            </label>
            <label>
              Last name *
              <input
                required
                value={form.last_name}
                onChange={(e) => update("last_name", e.target.value)}
              />
            </label>
            <label>
              Guardian name
              <input
                value={form.guardian_name}
                onChange={(e) => update("guardian_name", e.target.value)}
              />
            </label>
            <label>
              Guardian relation
              <select
                value={form.guardian_relation}
                onChange={(e) => update("guardian_relation", e.target.value)}
              >
                <option value="">—</option>
                <option>Father</option>
                <option>Husband</option>
                <option>Mother</option>
                <option>Guardian</option>
              </select>
            </label>
            <label>
              CNIC
              <input
                placeholder="35202-1234567-1"
                value={form.cnic}
                onChange={(e) => update("cnic", e.target.value)}
              />
            </label>
            <label>
              Date of birth
              <input
                type="date"
                value={form.date_of_birth}
                onChange={(e) => update("date_of_birth", e.target.value)}
              />
            </label>
            <label>
              Gender
              <select value={form.gender} onChange={(e) => update("gender", e.target.value)}>
                <option value="">—</option>
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </select>
            </label>
            <label>
              Marital status
              <select
                value={form.marital_status}
                onChange={(e) => update("marital_status", e.target.value)}
              >
                <option value="">—</option>
                <option>Single</option>
                <option>Married</option>
                <option>Divorced</option>
                <option>Widowed</option>
              </select>
            </label>
            <label>
              Phone
              <input
                placeholder="0300-1234567"
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
              />
            </label>
            <label>
              Alternate phone
              <input
                value={form.alternate_phone}
                onChange={(e) => update("alternate_phone", e.target.value)}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
              />
            </label>
            <label>
              Blood group
              <select
                value={form.blood_group}
                onChange={(e) => update("blood_group", e.target.value)}
              >
                <option value="">—</option>
                <option>A+</option>
                <option>A-</option>
                <option>B+</option>
                <option>B-</option>
                <option>AB+</option>
                <option>AB-</option>
                <option>O+</option>
                <option>O-</option>
              </select>
            </label>
            <label>
              City
              <input value={form.city} onChange={(e) => update("city", e.target.value)} />
            </label>
            <label>
              Province
              <select value={form.province} onChange={(e) => update("province", e.target.value)}>
                <option value="">—</option>
                {PROVINCES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label>
              Occupation
              <input
                value={form.occupation}
                onChange={(e) => update("occupation", e.target.value)}
              />
            </label>
          </div>

          <label>
            Address
            <input value={form.address} onChange={(e) => update("address", e.target.value)} />
          </label>

          <div className="grid">
            <label>
              Emergency contact name
              <input
                value={form.emergency_contact_name}
                onChange={(e) => update("emergency_contact_name", e.target.value)}
              />
            </label>
            <label>
              Emergency contact phone
              <input
                value={form.emergency_contact_phone}
                onChange={(e) => update("emergency_contact_phone", e.target.value)}
              />
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

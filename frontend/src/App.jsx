import { useEffect, useState, useCallback } from "react";
import {
  getPatients,
  createPatient,
  updatePatient,
  deletePatient,
  getMe,
  logout as apiLogout,
  getToken,
} from "./api.js";
import Login from "./components/Login.jsx";
import PatientForm from "./components/PatientForm.jsx";
import PatientList from "./components/PatientList.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const can = (perm) => user?.permissions?.includes(perm);

  // On load, if we have a token, restore the session.
  useEffect(() => {
    (async () => {
      if (getToken()) {
        try {
          setUser(await getMe());
        } catch {
          apiLogout();
        }
      }
      setAuthChecked(true);
    })();
  }, []);

  const load = useCallback(async (term = "") => {
    setLoading(true);
    setError("");
    try {
      setPatients(await getPatients(term));
    } catch (err) {
      setError(err.message);
      // A session that expired mid-use drops us back to the login screen.
      if (!getToken()) setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  // Debounced search.
  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search, user, load]);

  async function handleSave(data) {
    try {
      if (editing) {
        await updatePatient(editing.id, data);
      } else {
        await createPatient(data);
      }
      setShowForm(false);
      setEditing(null);
      await load(search);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this patient?")) return;
    try {
      await deletePatient(id);
      await load(search);
    } catch (err) {
      setError(err.message);
    }
  }

  function handleLogout() {
    apiLogout();
    setUser(null);
    setPatients([]);
  }

  if (!authChecked) return null; // brief blank while restoring session

  if (!user) return <Login onLoggedIn={setUser} />;

  return (
    <div className="container">
      <header className="header">
        <h1>Patient Management System</h1>
        <div className="user-box">
          <span className="user-name">
            {user.full_name} <span className="role-tag">{user.role}</span>
          </span>
          <button className="btn btn-sm" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      {error && <div className="alert">{error}</div>}

      <div className="toolbar">
        <input
          className="search"
          type="text"
          placeholder="Search by name, CNIC, MRN, phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {can("patients.create") && (
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            + Add Patient
          </button>
        )}
      </div>

      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <PatientList
          patients={patients}
          canEdit={can("patients.update")}
          canDelete={can("patients.delete")}
          onEdit={(p) => {
            setEditing(p);
            setShowForm(true);
          }}
          onDelete={handleDelete}
        />
      )}

      {showForm && (
        <PatientForm
          initial={editing}
          onSave={handleSave}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

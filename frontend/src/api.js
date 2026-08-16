// API wrapper with JWT auth. The token is kept in localStorage and attached
// to every request as a Bearer header.
const TOKEN_KEY = "pms_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...options, headers });

  // Token missing/expired/invalid — force a re-login.
  if (res.status === 401) {
    clearToken();
    throw new Error("Your session has expired. Please log in again.");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

// ---- Auth ----
export async function login(email, password) {
  const data = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setToken(data.token);
  return data.user;
}

export const getMe = () => request("/api/auth/me").then((d) => d.user);
export const logout = () => clearToken();

// ---- Patients ----
const BASE = "/api/patients";

export const getPatients = (search = "") =>
  request(`${BASE}${search ? `?search=${encodeURIComponent(search)}` : ""}`);

export const createPatient = (data) =>
  request(BASE, { method: "POST", body: JSON.stringify(data) });

export const updatePatient = (id, data) =>
  request(`${BASE}/${id}`, { method: "PUT", body: JSON.stringify(data) });

export const deletePatient = (id) => request(`${BASE}/${id}`, { method: "DELETE" });

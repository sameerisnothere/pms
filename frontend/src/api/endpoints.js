import { apiRequest, setToken, clearToken } from "./client.js";

// --- Auth ---
export const auth = {
  async login(email, password) {
    const data = await apiRequest("/api/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setToken(data.token);
    return data.user;
  },
  me: () => apiRequest("/api/auth/me").then((d) => d.user),
  logout: () => clearToken(),
};

// --- Dashboard ---
export const dashboard = {
  summary: () => apiRequest("/api/dashboard/summary"),
};

// --- Patients ---
export const patients = {
  list: (params) => apiRequest("/api/patients", { params }),
  get: (id) => apiRequest(`/api/patients/${id}`),
  create: (body) => apiRequest("/api/patients", { method: "POST", body }),
  update: (id, body) => apiRequest(`/api/patients/${id}`, { method: "PUT", body }),
  remove: (id) => apiRequest(`/api/patients/${id}`, { method: "DELETE" }),
};

// --- Clinical ---
export const visits = {
  list: (params) => apiRequest("/api/visits", { params }),
  create: (body) => apiRequest("/api/visits", { method: "POST", body }),
  update: (id, body) => apiRequest(`/api/visits/${id}`, { method: "PUT", body }),
  full: (id) => apiRequest(`/api/visits/${id}/full`),
  checkIn: (body) => apiRequest("/api/visits/check-in", { method: "POST", body }),
  markSeen: (id) => apiRequest(`/api/visits/${id}/seen`, { method: "POST" }),
};

export const diagnoses = {
  create: (body) => apiRequest("/api/diagnoses", { method: "POST", body }),
  remove: (id) => apiRequest(`/api/diagnoses/${id}`, { method: "DELETE" }),
};

export const prescriptions = {
  create: (body) => apiRequest("/api/prescriptions", { method: "POST", body }),
  remove: (id) => apiRequest(`/api/prescriptions/${id}`, { method: "DELETE" }),
};

export const surgeries = {
  list: (params) => apiRequest("/api/surgeries", { params }),
  create: (body) => apiRequest("/api/surgeries", { method: "POST", body }),
  update: (id, body) => apiRequest(`/api/surgeries/${id}`, { method: "PUT", body }),
  cancel: (id) => apiRequest(`/api/surgeries/${id}/cancel`, { method: "POST" }),
  complete: (id) => apiRequest(`/api/surgeries/${id}/complete`, { method: "POST" }),
};

export const appointments = {
  list: (params) => apiRequest("/api/appointments", { params }),
  create: (body) => apiRequest("/api/appointments", { method: "POST", body }),
  update: (id, body) => apiRequest(`/api/appointments/${id}`, { method: "PUT", body }),
};

// Patient-history sub-resources share a shape; build one accessor per type.
const historyResource = (name) => ({
  list: (patient_id) => apiRequest(`/api/history/${name}`, { params: { patient_id } }),
  create: (body) => apiRequest(`/api/history/${name}`, { method: "POST", body }),
  remove: (id) => apiRequest(`/api/history/${name}/${id}`, { method: "DELETE" }),
});

export const history = {
  allergies: historyResource("allergies"),
  conditions: historyResource("conditions"),
  surgical: historyResource("surgical"),
  family: historyResource("family"),
};

// --- Lab ---
export const lab = {
  tests: (params) => apiRequest("/api/lab/tests", { params }),
  orders: (params) => apiRequest("/api/lab/orders", { params }),
  results: (params) => apiRequest("/api/lab/results", { params }),
  removeOrder: (id) => apiRequest(`/api/lab/orders/${id}`, { method: "DELETE" }),
  investigations: (params) => apiRequest("/api/lab/investigations", { params }),
  addInvestigation: (body) => apiRequest("/api/lab/investigations", { method: "POST", body }),
  addResult: (itemId, body) =>
    apiRequest(`/api/lab/investigations/${itemId}/result`, { method: "POST", body }),
};

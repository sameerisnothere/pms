import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  dashboard,
  patients,
  visits,
  appointments,
  history,
  lab,
  diagnoses,
  prescriptions,
  surgeries,
} from "../api/endpoints.js";

// How often the patient list checks for arrivals from the other computer.
const ARRIVALS_REFRESH_MS = 30_000;

// Patient ids arrive as strings from the URL and numbers from the API, so every
// patient-scoped cache key uses the string form.
function invalidatePatientData(qc, patientId) {
  const id = String(patientId);
  qc.invalidateQueries({ queryKey: ["patients"] });
  qc.invalidateQueries({ queryKey: ["patient", id] });
  qc.invalidateQueries({ queryKey: ["visits", id] });
  qc.invalidateQueries({ queryKey: ["visitFull"] });
  qc.invalidateQueries({ queryKey: ["investigations", id] });
  qc.invalidateQueries({ queryKey: ["summary"] });
}

// --- Dashboard ---
export const useSummary = () =>
  useQuery({ queryKey: ["summary"], queryFn: dashboard.summary });

// --- Patients ---
export const usePatients = (search) =>
  useQuery({
    queryKey: ["patients", search],
    queryFn: () => patients.list(search ? { search } : undefined),
    refetchInterval: ARRIVALS_REFRESH_MS,
  });

export const usePatient = (id) =>
  useQuery({ queryKey: ["patient", String(id)], queryFn: () => patients.get(id), enabled: !!id });

export function usePatientMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["patients"] });
    qc.invalidateQueries({ queryKey: ["summary"] });
  };
  return {
    create: useMutation({ mutationFn: patients.create, onSuccess: invalidate }),
    update: useMutation({
      mutationFn: ({ id, data }) => patients.update(id, data),
      onSuccess: (_d, { id }) => {
        invalidate();
        qc.invalidateQueries({ queryKey: ["patient", String(id)] });
      },
    }),
    remove: useMutation({ mutationFn: patients.remove, onSuccess: invalidate }),
  };
}

// --- Clinical (patient-scoped) ---
export const useVisits = (patientId, options) =>
  useQuery({
    queryKey: ["visits", String(patientId)],
    queryFn: () => visits.list({ patient_id: patientId }),
    enabled: !!patientId,
    ...options,
  });

export const useVisitFull = (id) =>
  useQuery({ queryKey: ["visitFull", String(id)], queryFn: () => visits.full(id), enabled: !!id });

export const useHistory = (type, patientId) =>
  useQuery({
    queryKey: ["history", type, String(patientId)],
    queryFn: () => history[type].list(patientId),
    enabled: !!patientId,
  });

export const useAppointments = () =>
  useQuery({ queryKey: ["appointments"], queryFn: () => appointments.list() });

// Creates a visit, or fills in an existing one when `id` is given.
export function useSaveVisit(patientId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => (id ? visits.update(id, data) : visits.create(data)),
    onSuccess: () => invalidatePatientData(qc, patientId),
  });
}

export function useCheckIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: visits.checkIn,
    onSuccess: (_d, { patient_id }) => invalidatePatientData(qc, patient_id),
  });
}

export function useMarkSeen() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: visits.markSeen,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["patients"] }),
  });
}

export function useCreateHistory(type, patientId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: history[type].create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["history", type, String(patientId)] });
      qc.invalidateQueries({ queryKey: ["patient", String(patientId)] });
      qc.invalidateQueries({ queryKey: ["patients"] });
    },
  });
}

// --- Visit details ---
export function useDiagnosisMutations(patientId) {
  const qc = useQueryClient();
  const onSuccess = () => invalidatePatientData(qc, patientId);
  return {
    create: useMutation({ mutationFn: diagnoses.create, onSuccess }),
    remove: useMutation({ mutationFn: diagnoses.remove, onSuccess }),
  };
}

export function usePrescriptionMutations(patientId) {
  const qc = useQueryClient();
  const onSuccess = () => invalidatePatientData(qc, patientId);
  return {
    create: useMutation({ mutationFn: prescriptions.create, onSuccess }),
    remove: useMutation({ mutationFn: prescriptions.remove, onSuccess }),
  };
}

// --- Investigations ---
export const useLabTests = () =>
  useQuery({ queryKey: ["labTests"], queryFn: () => lab.tests({ is_active: true }) });

export const useInvestigations = (patientId) =>
  useQuery({
    queryKey: ["investigations", String(patientId)],
    queryFn: () => lab.investigations({ patient_id: patientId }),
    enabled: !!patientId,
  });

export function useInvestigationMutations(patientId) {
  const qc = useQueryClient();
  const onSuccess = () => {
    invalidatePatientData(qc, patientId);
    qc.invalidateQueries({ queryKey: ["labTests"] });
  };
  return {
    create: useMutation({ mutationFn: lab.addInvestigation, onSuccess }),
    addResult: useMutation({ mutationFn: ({ itemId, data }) => lab.addResult(itemId, data), onSuccess }),
    remove: useMutation({ mutationFn: lab.removeOrder, onSuccess }),
  };
}

// --- Surgeries ---
export const useSurgeries = () =>
  useQuery({ queryKey: ["surgeries"], queryFn: () => surgeries.list() });

export function useSurgeryMutations() {
  const qc = useQueryClient();
  const onSuccess = () => {
    qc.invalidateQueries({ queryKey: ["surgeries"] });
    qc.invalidateQueries({ queryKey: ["appointments"] });
    qc.invalidateQueries({ queryKey: ["summary"] });
    qc.invalidateQueries({ queryKey: ["visitFull"] });
    qc.invalidateQueries({ queryKey: ["visits"] });
    qc.invalidateQueries({ queryKey: ["history"] });
    qc.invalidateQueries({ queryKey: ["patient"] });
    qc.invalidateQueries({ queryKey: ["patients"] });
  };
  return {
    create: useMutation({ mutationFn: surgeries.create, onSuccess }),
    update: useMutation({ mutationFn: ({ id, data }) => surgeries.update(id, data), onSuccess }),
    cancel: useMutation({ mutationFn: surgeries.cancel, onSuccess }),
    complete: useMutation({ mutationFn: surgeries.complete, onSuccess }),
  };
}

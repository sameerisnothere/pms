import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { dashboard, patients, visits, appointments, history, lab } from "../api/endpoints.js";

// --- Dashboard ---
export const useSummary = () =>
  useQuery({ queryKey: ["summary"], queryFn: dashboard.summary });

// --- Patients ---
export const usePatients = (search) =>
  useQuery({
    queryKey: ["patients", search],
    queryFn: () => patients.list(search ? { search } : undefined),
  });

export const usePatient = (id) =>
  useQuery({ queryKey: ["patient", id], queryFn: () => patients.get(id), enabled: !!id });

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
export const useVisits = (patientId) =>
  useQuery({
    queryKey: ["visits", patientId],
    queryFn: () => visits.list({ patient_id: patientId }),
    enabled: !!patientId,
  });

export const useLabResults = (patientId) =>
  useQuery({
    queryKey: ["labResults", patientId],
    queryFn: () => lab.results({ patient_id: patientId }),
    enabled: !!patientId,
  });

export const useHistory = (type, patientId) =>
  useQuery({
    queryKey: ["history", type, patientId],
    queryFn: () => history[type].list(patientId),
    enabled: !!patientId,
  });

export const useAppointments = () =>
  useQuery({ queryKey: ["appointments"], queryFn: () => appointments.list() });

export function useCreateVisit(patientId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: visits.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["visits", patientId] });
      qc.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}

export function useCreateHistory(type, patientId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: history[type].create,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["history", type, patientId] }),
  });
}

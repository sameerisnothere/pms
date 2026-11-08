import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Center, Loader } from "@mantine/core";
import ProtectedRoute from "./auth/ProtectedRoute.jsx";
import AppLayout from "./layout/AppLayout.jsx";

// Lazy-load pages so each route ships as its own chunk.
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const PatientsPage = lazy(() => import("./pages/PatientsPage.jsx"));
const PatientDetailPage = lazy(() => import("./pages/PatientDetailPage.jsx"));
const AppointmentsPage = lazy(() => import("./pages/AppointmentsPage.jsx"));
const SurgeriesPage = lazy(() => import("./pages/SurgeriesPage.jsx"));

const PageFallback = () => (
  <Center h="60vh">
    <Loader color="brand" />
  </Center>
);

export default function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="patients" element={<PatientsPage />} />
            <Route path="patients/:id" element={<PatientDetailPage />} />
            <Route path="appointments" element={<AppointmentsPage />} />
            <Route path="surgeries" element={<SurgeriesPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

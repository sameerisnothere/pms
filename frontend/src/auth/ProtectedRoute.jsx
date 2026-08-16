import { Navigate, Outlet } from "react-router-dom";
import { Center, Loader } from "@mantine/core";
import { useAuth } from "./AuthContext.jsx";

export default function ProtectedRoute() {
  const { user, ready } = useAuth();

  if (!ready) {
    return (
      <Center h="100vh">
        <Loader color="brand" />
      </Center>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

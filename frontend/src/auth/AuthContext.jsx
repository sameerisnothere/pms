import { createContext, useContext, useEffect, useState } from "react";
import { auth } from "../api/endpoints.js";
import { getToken } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // Restore the session from a stored token on first load.
  useEffect(() => {
    (async () => {
      if (getToken()) {
        try {
          setUser(await auth.me());
        } catch {
          auth.logout();
        }
      }
      setReady(true);
    })();
  }, []);

  // Any request that hits a 401 (expired/invalid token) drops us to login.
  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener("pms:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("pms:unauthorized", handleUnauthorized);
  }, []);

  const value = {
    user,
    ready,
    login: async (email, password) => {
      const u = await auth.login(email, password);
      setUser(u);
      return u;
    },
    logout: () => {
      auth.logout();
      setUser(null);
    },
    can: (perm) => !!user?.permissions?.includes(perm),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

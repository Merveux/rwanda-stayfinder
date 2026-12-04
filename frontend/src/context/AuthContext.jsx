import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { tokenStore } from "../services/api";
import { authApi } from "../services";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const loadUser = useCallback(async () => {
    if (!tokenStore.access && !tokenStore.refresh) {
      setReady(true);
      return;
    }
    try {
      setUser(await authApi.me());
    } catch {
      tokenStore.clear();
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    loadUser();
    const onLogout = () => setUser(null);
    window.addEventListener("rsf:logout", onLogout);
    return () => window.removeEventListener("rsf:logout", onLogout);
  }, [loadUser]);

  const finishAuth = (data) => {
    tokenStore.set(data);
    setUser(data.user);
    return data.user;
  };

  const value = useMemo(() => ({
    user,
    ready,
    isAuthenticated: !!user,
    isOwner: user?.role === "owner" || user?.is_platform_admin,
    isAdmin: !!user?.is_platform_admin,
    login: async (email, password) => finishAuth(await authApi.login(email, password)),
    register: async (data) => finishAuth(await authApi.register(data)),
    registerOwner: async (data) => finishAuth(await authApi.registerOwner(data)),
    logout: async () => {
      const refresh = tokenStore.refresh;
      try { if (refresh) await authApi.logout(refresh); } catch { /* token may already be invalid */ }
      tokenStore.clear();
      setUser(null);
    },
    refreshUser: loadUser,
    setUser,
  }), [user, ready, loadUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

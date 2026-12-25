import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { api, ApiError, errorMessage, getToken, setToken, setOnUnauthorized, setOnPasswordChangeRequired } from "./api";

interface User {
  id: number;
  email: string;
  fullName: string;
  role: "ADMIN" | "STUDENT";
  mustChangePassword: boolean;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  /** The server refused the token, as opposed to the user signing out. */
  sessionEnded: boolean;
  /** A token is stored but the user could not be loaded. */
  restoreError: string;
  retryRestore: () => void;
  logout: () => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [restoreError, setRestoreError] = useState("");

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setSessionEnded(false);
    setRestoreError("");
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => {
      logout();
      setSessionEnded(true);
    });
  }, [logout]);

  useEffect(() => {
    setOnPasswordChangeRequired(() => setUser((u) => (u ? { ...u, mustChangePassword: true } : u)));
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) return;
    try {
      setUser(await api<User>("/api/auth/me"));
      setSessionEnded(false);
      setRestoreError("");
    } catch (e) {
      // a 401 already logged out via the global handler; anything else keeps the token for a retry
      if (!(e instanceof ApiError) || e.status !== 401) setRestoreError(errorMessage(e));
      throw e;
    }
  }, []);

  const retryRestore = useCallback(() => {
    refreshUser().catch(() => {}).finally(() => setLoading(false));
  }, [refreshUser]);

  useEffect(retryRestore, [retryRestore]);

  const changePassword = async (currentPassword: string, newPassword: string) => {
    // the server invalidates every older token, so take the new one before asking who we are
    const res = await api<{ message: string; token: string }>("/api/auth/change-password", {
      method: "POST",
      body: { currentPassword, newPassword },
    });
    setToken(res.token);
    await refreshUser();
  };

  return (
    <AuthContext.Provider value={{ user, loading, sessionEnded, restoreError, retryRestore, logout, changePassword, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

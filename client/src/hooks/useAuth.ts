import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { jsx as _jsx } from "react/jsx-runtime";

export interface AuthUser {
  id: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  role: string;
  provider: string | null;
  githubLogin: string | null;
  isDemoUser: boolean;
}

interface AuthContextValue {
  user: AuthUser | null | undefined;
  loading: boolean;
  isAdmin: boolean;
  isDemoUser: boolean;
  logout: () => Promise<void>;
  demoLogin: (email: string, password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  useEffect(() => {
    fetch("/auth/me")
      .then((r) => r.json())
      .then((data) => setUser(data))
      .catch(() => setUser(null));
  }, []);

  const logout = useCallback(async () => {
    await fetch("/auth/logout", { method: "POST" });
    setUser(null);
    window.location.href = "/";
  }, []);

  const demoLogin = useCallback(async (email: string, password: string) => {
    const r = await fetch("/auth/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      throw new Error(body.error ?? "Admin login failed.");
    }
    const data = await r.json();
    setUser(data);
  }, []);

  const value: AuthContextValue = {
    user,
    loading: user === undefined,
    isAdmin: user?.role === "admin",
    isDemoUser: user?.isDemoUser === true,
    logout,
    demoLogin,
  };

  return _jsx(AuthContext.Provider, { value, children });
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

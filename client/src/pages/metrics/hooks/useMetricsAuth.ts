import { useState, useCallback } from "react";

const STORAGE_KEY = "metrics_auth_token";

export function getMetricsToken(): string | null {
  return localStorage.getItem(STORAGE_KEY);
}

export function useMetricsAuth() {
  const [token, setTokenState] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEY),
  );

  const login = useCallback((t: string) => {
    localStorage.setItem(STORAGE_KEY, t);
    setTokenState(t);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setTokenState(null);
  }, []);

  return { token, isAuthed: !!token, login, logout };
}

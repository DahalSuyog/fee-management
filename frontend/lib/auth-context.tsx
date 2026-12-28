"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { authClient } from "./auth-client";
import type { Admin } from "./types";

interface AuthContextValue {
  admin: Admin | null;
  /** True until the stored token has been checked against /auth/me. */
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}
const UNREACHABLE = {
  data: null,
  error: { message: "Cannot reach the server. Check that the API is running." },
};
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);

  const router = useRouter();

  // Check the stored token once on load.
  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      const { data } = await authClient.getSession().catch(() => UNREACHABLE);
      if (!cancelled) {
        setAdmin(data?.user ?? null);
        setLoading(false);
      }
    };
    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data, error } = await authClient.signIn
      .email({ email, password })
      .catch(() => UNREACHABLE);
    if (error || !data) throw new Error(error?.message ?? "Login failed");
    setAdmin(data.user);
  }, []);

  const logout = useCallback(async () => {
    const { error } = await authClient.signOut().catch(() => UNREACHABLE);
    if (error) return; // The cookie is still valid: stay logged in.
    setAdmin(null);
    router.replace("/login");
  }, [router]);

  const value = useMemo(
    () => ({ admin, loading, login, logout }),
    [admin, loading, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}

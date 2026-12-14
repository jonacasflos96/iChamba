import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AuthUser } from "@workspace/api-client-react";

export interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refreshUser: () => Promise<AuthUser | null>;
  login: (returnTo?: string) => void;
  logout: (returnTo?: string) => void;
}

const AuthContext = createContext<AuthState | null>(null);

function resolveReturnTo(path: string | undefined, basePath: string) {
  const base = basePath.replace(/\/+$/, "");
  if (!path) return `${base}/` || "/";
  const route = path.startsWith("/") ? path : `/${path}`;
  if (base && (route === base || route.startsWith(`${base}/`))) return route;
  return `${base}${route}` || "/";
}

export function AuthProvider({ children, basePath = "/" }: { children: ReactNode; basePath?: string }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/user", { credentials: "include", cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`Authentication request failed: ${response.status}`);
        return response.json() as Promise<{ user: AuthUser | null }>;
      })
      .then((result) => {
        if (!cancelled) {
          setUser(result.user ?? null);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null);
          setIsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback((returnTo?: string) => {
    window.location.href = `${basePath.replace(/\/+$/, "")}/login?returnTo=${encodeURIComponent(resolveReturnTo(returnTo, basePath))}`;
  }, [basePath]);
  const logout = useCallback((returnTo?: string) => {
    window.location.href = `/api/logout?returnTo=${encodeURIComponent(resolveReturnTo(returnTo, basePath))}`;
  }, [basePath]);
  const refreshUser = useCallback(async () => {
    const response = await fetch("/api/auth/user", { credentials: "include", cache: "no-store" });
    if (!response.ok) throw new Error(`Authentication request failed: ${response.status}`);
    const result = await response.json() as { user: AuthUser | null };
    setUser(result.user ?? null);
    return result.user ?? null;
  }, []);
  const value = useMemo<AuthState>(() => ({
    user,
    isLoading,
    isAuthenticated: user !== null,
    refreshUser,
    login,
    logout,
  }), [user, isLoading, refreshUser, login, logout]);

  return createElement(AuthContext.Provider, { value }, children);
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}

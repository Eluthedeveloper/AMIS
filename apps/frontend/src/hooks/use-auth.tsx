import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { clearAccessToken, getAccessToken, setAccessToken } from '@/lib/api';
import { authService } from '@/services/auth.service';
import type { AuthResponse, Role, User } from '@/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
  applyAuth: (result: AuthResponse) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const applyAuth = useCallback((result: AuthResponse) => {
    setAccessToken(result.accessToken);
    setUser(result.user);
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      if (getAccessToken()) {
        const me = await authService.me();
        setUser(me);
        return;
      }
      const refreshed = await authService.refresh();
      applyAuth(refreshed);
    } catch {
      try {
        const refreshed = await authService.refresh();
        applyAuth(refreshed);
      } catch {
        clearAccessToken();
        setUser(null);
      }
    }
  }, [applyAuth]);

  useEffect(() => {
    let mounted = true;
    bootstrap().finally(() => {
      if (mounted) setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [bootstrap]);

  useEffect(() => {
    const handler = () => {
      clearAccessToken();
      setUser(null);
    };
    window.addEventListener('bva:unauthorized', handler);
    return () => window.removeEventListener('bva:unauthorized', handler);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await authService.login(email, password);
      applyAuth(result);
      return result.user;
    },
    [applyAuth],
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // ignore network errors on logout
    }
    clearAccessToken();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await authService.me();
      setUser(me);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login,
      logout,
      refreshUser,
      hasRole: (...roles: Role[]) => Boolean(user && roles.includes(user.role)),
      applyAuth,
    }),
    [user, loading, login, logout, refreshUser, applyAuth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

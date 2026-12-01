import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  loginRequest,
  logoutRequest,
  meRequest,
} from '../api/auth';
import {setUnauthorizedHandler} from '../api/client';
import {DEFAULT_API_BASE_URL} from '../config/env';
import {
  clearSession,
  getApiBaseUrl,
  getToken,
  setApiBaseUrl,
  setToken as saveToken,
} from '../storage/tokenStorage';
import {AuthUser, UserRole} from '../types/api';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  apiBaseUrl: string;
  isBootstrapping: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateApiBaseUrl: (url: string) => Promise<string>;
  hasRole: (roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [apiBaseUrl, setApiBaseUrlState] = useState<string>(DEFAULT_API_BASE_URL);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(true);

  const handleForcedLogout = useCallback(() => {
    clearSession().catch(() => {});
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleForcedLogout);
    return () => setUnauthorizedHandler(null);
  }, [handleForcedLogout]);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const [storedUrl, storedToken] = await Promise.all([
          getApiBaseUrl(),
          getToken(),
        ]);

        if (!active) {
          return;
        }

        setApiBaseUrlState(storedUrl);

        if (storedToken) {
          setToken(storedToken);
          const me = await meRequest();
          if (active && me.success) {
            setUser(me.user);
          }
        }
      } catch {
        await clearSession();
        if (active) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setIsBootstrapping(false);
        }
      }
    }

    bootstrap();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await loginRequest(email.trim(), password);
    await saveToken(response.token);
    setToken(response.token);
    setUser(response.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Aunque el servidor falle o el token haya expirado, limpiamos la sesión local
    } finally {
      await clearSession();
      setToken(null);
      setUser(null);
    }
  }, []);

  const updateApiBaseUrl = useCallback(async (url: string) => {
    const normalized = await setApiBaseUrl(url);
    setApiBaseUrlState(normalized);
    return normalized;
  }, []);

  const hasRole = useCallback(
    (allowedRoles: UserRole[]) => {
      if (!user || !Array.isArray(user.roles)) {
        return false;
      }
      return user.roles.some(role => allowedRoles.includes(role));
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      apiBaseUrl,
      isBootstrapping,
      isAuthenticated: Boolean(token && user),
      login,
      logout,
      updateApiBaseUrl,
      hasRole,
    }),
    [
      user,
      token,
      apiBaseUrl,
      isBootstrapping,
      login,
      logout,
      updateApiBaseUrl,
      hasRole,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider.');
  }
  return ctx;
}

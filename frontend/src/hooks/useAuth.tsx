import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ensureCsrfToken } from '../services/apiClient';
import { authApi, type SessionMeta, type UserProfile } from '../services/authApi';

export type VaultVisualState =
  | 'idle'
  | 'focus'
  | 'loading'
  | 'success'
  | 'error';

interface AuthContextValue {
  user: UserProfile | null;
  session: SessionMeta | null;
  activeSessionCount: number;
  initializing: boolean;
  visualState: VaultVisualState;
  setVisualState: (state: VaultVisualState) => void;
  setAuthenticatedSession: (payload: {
    user: UserProfile;
    session: SessionMeta;
  }) => void;
  refreshSession: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<SessionMeta | null>(null);
  const [activeSessionCount, setActiveSessionCount] = useState(0);
  const [initializing, setInitializing] = useState(true);
  const [visualState, setVisualState] = useState<VaultVisualState>('idle');

  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      const res = await authApi.me();
      setUser(res.data.user);
      setSession(res.data.session);
      setActiveSessionCount(res.data.activeSessionCount);
      return true;
    } catch {
      setUser(null);
      setSession(null);
      setActiveSessionCount(0);
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await ensureCsrfToken().catch(() => undefined);
        await refreshSession();
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshSession]);

  const setAuthenticatedSession = useCallback(
    (payload: { user: UserProfile; session: SessionMeta }) => {
      setUser(payload.user);
      setSession(payload.session);
      setActiveSessionCount((prev) => Math.max(1, prev));
      setVisualState('success');
    },
    [],
  );

  const logout = useCallback(async () => {
    setVisualState('loading');
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setSession(null);
      setActiveSessionCount(0);
      setVisualState('idle');
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      activeSessionCount,
      initializing,
      visualState,
      setVisualState,
      setAuthenticatedSession,
      refreshSession,
      logout,
    }),
    [
      user,
      session,
      activeSessionCount,
      initializing,
      visualState,
      setAuthenticatedSession,
      refreshSession,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

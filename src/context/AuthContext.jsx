import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  login as apiLogin,
  logout as apiLogout,
  setUnauthorizedHandler,
} from '../api.js';
import {
  clearAuthSession,
  getRemainingMs,
  isSessionExpired,
  loadAuthSession,
  saveAuthSession,
} from '../utils/authStorage.js';
import { ROLE_DEFAULT_ROUTE } from '../utils/roles.js';

export const SESSION_EXPIRED_MESSAGE = 'Session expired, please login again';

const AuthContext = createContext(null);

const MAX_TIMEOUT_MS = 2_147_483_647;

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const timerRef = useRef(null);

  const [initialState] = useState(() => {
    const stored = loadAuthSession();
    if (!stored) {
      return { session: null, expiredOnBoot: false };
    }
    if (isSessionExpired(stored.expiresAt)) {
      clearAuthSession();
      return { session: null, expiredOnBoot: true };
    }
    return { session: stored, expiredOnBoot: false };
  });

  const [session, setSession] = useState(initialState.session);
  const [sessionMessage, setSessionMessage] = useState(
    initialState.expiredOnBoot ? SESSION_EXPIRED_MESSAGE : null
  );

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const expireSession = useCallback(() => {
    clearTimer();
    clearAuthSession();
    setSession(null);
    setSessionMessage(SESSION_EXPIRED_MESSAGE);
    navigate('/login', {
      replace: true,
      state: { sessionMessage: SESSION_EXPIRED_MESSAGE },
    });
  }, [clearTimer, navigate]);

  useEffect(() => {
    setUnauthorizedHandler(expireSession);
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [expireSession]);

  useEffect(() => {
    clearTimer();
    if (!session) return undefined;

    const scheduleCheck = () => {
      const remaining = getRemainingMs(session.expiresAt);
      if (remaining <= 0) {
        expireSession();
        return;
      }
      const delay = Math.min(remaining, MAX_TIMEOUT_MS);
      timerRef.current = window.setTimeout(() => {
        if (isSessionExpired(session.expiresAt)) {
          expireSession();
        } else {
          scheduleCheck();
        }
      }, delay);
    };

    scheduleCheck();
    return clearTimer;
  }, [session, clearTimer, expireSession]);

  useEffect(() => {
    if (!session) return;
    const latestStored = loadAuthSession();
    if (
      !latestStored ||
      isSessionExpired(latestStored.expiresAt) ||
      isSessionExpired(session.expiresAt)
    ) {
      expireSession();
    }
  }, [location.pathname, location.search, session, expireSession]);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage(null);
  }, []);

  const login = useCallback(
    async (email, password) => {
      const result = await apiLogin({ email, password });
      const nextSession = {
        token: result.token,
        role: result.role,
        name: result.name,
        expiresAt: result.expiresAt,
      };
      saveAuthSession(nextSession);
      setSession(nextSession);
      setSessionMessage(null);
      navigate(ROLE_DEFAULT_ROUTE[nextSession.role], { replace: true });
    },
    [navigate]
  );

  const logout = useCallback(async () => {
    const tokenToInvalidate = session?.token;
    clearTimer();
    clearAuthSession();
    setSession(null);
    setSessionMessage(null);
    if (tokenToInvalidate) {
      await apiLogout(tokenToInvalidate);
    }
    navigate('/login', { replace: true });
  }, [session, clearTimer, navigate]);

  const value = useMemo(
    () => ({
      session,
      isAuthenticated: Boolean(session && !isSessionExpired(session.expiresAt)),
      sessionMessage,
      clearSessionMessage,
      login,
      logout,
      expireSession,
    }),
    [session, sessionMessage, clearSessionMessage, login, logout, expireSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

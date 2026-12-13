import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  fetchCurrentUser,
  googleSignInUser,
  loginUser,
  logoutUser,
  registerUser,
} from "../services/authService.js";
import {
  resetSessionExpiryNotice,
  subscribeToSessionExpiry,
} from "../services/api.js";
import AuthContext from "./authContext.js";

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("checking");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [sessionError, setSessionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const hadAuthenticatedSession = useRef(false);
  const location = useLocation();
  const navigate = useNavigate();

  const checkSession = useCallback(async ({ signal } = {}) => {
    try {
      const currentUser = await fetchCurrentUser({ signal });

      if (signal?.aborted) {
        return null;
      }

      setUser(currentUser ?? null);
      setStatus(currentUser ? "authenticated" : "unauthenticated");
      hadAuthenticatedSession.current = Boolean(currentUser);
      setSessionError(null);
      return currentUser ?? null;
    } catch (error) {
      if (signal?.aborted) {
        return null;
      }

      const sessionWasExpired =
        error.isUnauthorized && hadAuthenticatedSession.current;
      hadAuthenticatedSession.current = false;
      setUser(null);
      setStatus("unauthenticated");
      setSessionExpired(sessionWasExpired);
      setSessionError(error.isUnauthorized ? null : error);
      return null;
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        void checkSession({ signal: controller.signal });
      }
    });

    return () => {
      controller.abort();
    };
  }, [checkSession]);

  useEffect(() => {
    function handlePageShow(event) {
      if (!event.persisted) {
        return;
      }

      hadAuthenticatedSession.current = false;
      setUser(null);
      setStatus("checking");
      setSessionExpired(false);
      setSessionError(null);
      void checkSession();
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [checkSession]);

  useEffect(
    () =>
      subscribeToSessionExpiry(() => {
        setUser(null);
        setStatus("unauthenticated");
        hadAuthenticatedSession.current = false;
        setSessionExpired(true);
        setSessionError(null);

        if (location.pathname !== "/login") {
          navigate("/login", {
            replace: true,
            state: { sessionExpired: true },
          });
        }
      }),
    [location.pathname, navigate],
  );

  const completeSignIn = useCallback(
    async (requestSignIn) => {
      setNotice(null);
      setSessionError(null);

      try {
        const authenticatedUser =
          (await requestSignIn()) ?? (await fetchCurrentUser());

        if (!authenticatedUser) {
          const error = new Error(
            "We could not load your account. Please try signing in again.",
          );
          Object.assign(error, {
            status: null,
            isNetworkError: false,
            isTimeout: false,
            isUnauthorized: false,
          });
          throw error;
        }

        setUser(authenticatedUser);
        setStatus("authenticated");
        hadAuthenticatedSession.current = true;
        setSessionExpired(false);
        setSessionError(null);
        resetSessionExpiryNotice();
        return authenticatedUser;
      } catch (error) {
        setUser(null);
        setStatus("unauthenticated");
        hadAuthenticatedSession.current = false;
        throw error;
      }
    },
    [],
  );

  const login = useCallback(
    (credentials) => completeSignIn(() => loginUser(credentials)),
    [completeSignIn],
  );

  const loginWithGoogle = useCallback(
    (credential) => completeSignIn(() => googleSignInUser(credential)),
    [completeSignIn],
  );

  const register = useCallback(async (registrationData) => {
    setNotice(null);
    return registerUser(registrationData);
  }, []);

  const logout = useCallback(async () => {
    setIsLoggingOut(true);
    setNotice(null);
    let logoutNotice;

    try {
      await logoutUser();
      logoutNotice = { type: "success", message: "You have been signed out." };
    } catch (error) {
      logoutNotice = {
        type: "error",
        message: error.message || "Sign out could not reach the server.",
      };
    } finally {
      setUser(null);
      setStatus("unauthenticated");
      hadAuthenticatedSession.current = false;
      setSessionExpired(false);
      setSessionError(null);
      setIsLoggingOut(false);
      setNotice(logoutNotice);
      resetSessionExpiryNotice();
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  const clearNotice = useCallback(() => setNotice(null), []);
  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);

  const value = useMemo(
    () => ({
      user,
      status,
      sessionExpired,
      sessionError,
      notice,
      isLoggingOut,
      login,
      loginWithGoogle,
      register,
      logout,
      checkSession,
      clearNotice,
      clearSessionExpired,
    }),
    [
      user,
      status,
      sessionExpired,
      sessionError,
      notice,
      isLoggingOut,
      login,
      loginWithGoogle,
      register,
      logout,
      checkSession,
      clearNotice,
      clearSessionExpired,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

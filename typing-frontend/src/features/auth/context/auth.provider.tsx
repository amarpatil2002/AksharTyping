import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";

import { notify } from "../../../utils/notify";

import {
  clearAccessToken,
  getAccessToken,
  refreshAccessToken,
  setAccessToken,
  setAuthFailureHandler,
} from "../../../shared/api/axios";

import { authService } from "../services/authService";

import type {
  AuthContextValue,
  AuthStatus,
  AuthUser,
  LoginPayload,
  RegisterPayload,
  RequestOtpPayload,
  ResetPasswordPayload,
  VerifyOtpPayload,
  VerifyOtpApiResponse,
} from "../types/auth.types";

import { AuthContext } from "./auth.context";

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [signedOut, setSignedOut] = useState(false);
  const clearSignedOut = useCallback(() => setSignedOut(false), []);

  // Prevent duplicate session restoration requests.
  const restoreRef = useRef<Promise<void> | null>(null);

  // Prevent updates after unmount.
  const mountedRef = useRef(false);

  // Lets the session-expired handler know if someone was actually signed in.
  const statusRef = useRef<AuthStatus>("loading");

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // --------------------------------------------------
  // Session restoration
  // --------------------------------------------------

  const restoreSession = useCallback(async () => {
    try {
      let token = getAccessToken();

      // Restore the access token using the HttpOnly refresh cookie.
      if (!token) {
        token = await refreshAccessToken();
      }

      if (!token) {
        throw new Error("Unable to restore access token.");
      }

      // Validate token and fetch authenticated user.
      const currentUser = await authService.getCurrentUser();

      if (!mountedRef.current) return;

      setUser(currentUser);
      setStatus("authenticated");
    } catch {
      if (!mountedRef.current) return;

      clearAccessToken();
      setUser(null);
      setStatus("unauthenticated");
    }
  }, []);

  // --------------------------------------------------
  // Load session once
  // --------------------------------------------------

  const loadUser = useCallback(() => {
    if (!restoreRef.current) {
      restoreRef.current = restoreSession().finally(() => {
        restoreRef.current = null;
      });
    }

    return restoreRef.current;
  }, [restoreSession]);

  // --------------------------------------------------
  // Initialize authentication
  // --------------------------------------------------

  useEffect(() => {
    mountedRef.current = true;

    void loadUser();

    return () => {
      mountedRef.current = false;
    };
  }, [loadUser]);

  // --------------------------------------------------
  // Handle expired or invalid sessions
  // --------------------------------------------------

  useEffect(() => {
    setAuthFailureHandler(() => {
      if (!mountedRef.current) return;

      const wasSignedIn = statusRef.current === "authenticated";

      clearAccessToken();
      setUser(null);
      setStatus("unauthenticated");

      // Tell the user why they were sent to the sign-in screen.
      if (wasSignedIn) {
        notify.warning("Your session has expired. Please sign in again.");
      }
    });

    return () => {
      setAuthFailureHandler(null);
    };
  }, []);

  // --------------------------------------------------
  // Synchronize user identity after profile updates
  // --------------------------------------------------

  const updateAuthUser = useCallback((updates: Partial<AuthUser>) => {
    setUser((currentUser) =>
      currentUser ? { ...currentUser, ...updates } : currentUser,
    );
  }, []);

  // --------------------------------------------------
  // Login
  // --------------------------------------------------

  const login = useCallback(async (payload: LoginPayload) => {
    const response = await authService.login(payload);
    const result = response.data;

    if (!result?.accessToken) {
      throw new Error("Login response did not contain an access token.");
    }

    setAccessToken(result.accessToken);

    setUser(result.user);
    setStatus("authenticated");
    setSignedOut(false);

    return response;
  }, []);

  // --------------------------------------------------
  // Logout
  // --------------------------------------------------

  const logout = useCallback(async () => {
    // Clear local session immediately.
    clearAccessToken();
    setUser(null);
    setStatus("unauthenticated");
    setSignedOut(true);

    try {
      await authService.logout();
    } catch {
      // The screen is already signed out; only the server call failed, so the
      // refresh cookie may still be valid until it expires.
      notify.warning(
        "You were signed out on this device, but we could not reach the server to end your session.",
      );
    }
  }, []);

  // --------------------------------------------------
  // Request OTP
  // --------------------------------------------------

  const requestOtp = useCallback(async (payload: RequestOtpPayload) => {
    return authService.requestOtp(payload);
  }, []);

  // --------------------------------------------------
  // Verify OTP
  // --------------------------------------------------

  const verifyOtp = useCallback(
    async (payload: VerifyOtpPayload): Promise<VerifyOtpApiResponse> => {
      return authService.verifyOtp(payload);
    },
    [],
  );

  // --------------------------------------------------
  // Register
  // --------------------------------------------------

  const register = useCallback(async (payload: RegisterPayload) => {
    const result = await authService.register(payload);

    return result;
  }, []);

  // --------------------------------------------------
  // Reset password
  // --------------------------------------------------

  const resetPassword = useCallback(async (payload: ResetPasswordPayload) => {
    const result = await authService.resetPassword(payload);

    return result;
  }, []);

  // --------------------------------------------------
  // Context value
  // --------------------------------------------------

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      login,
      logout,
      signedOut,
      clearSignedOut,
      updateAuthUser,
      requestOtp,
      verifyOtp,
      register,
      resetPassword,
    }),
    [
      user,
      status,
      login,
      logout,
      signedOut,
      clearSignedOut,
      updateAuthUser,
      requestOtp,
      verifyOtp,
      register,
      resetPassword,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";

import { toast } from "sonner";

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
  VerifyOtpResponse,
} from "../types/auth.types";

import { AuthContext } from "./authContextStore";

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);

  const [status, setStatus] = useState<AuthStatus>("loading");

  // Prevent duplicate restoration requests.
  const restoreRef = useRef<Promise<void> | null>(null);

  // Prevent state updates after the provider unmounts.
  const mountedRef = useRef(true);

  // --------------------------------------------------
  // Session restoration
  // --------------------------------------------------

  const restoreSession = useCallback(async () => {
    try {
      let token = getAccessToken();

      // On page reload, the in-memory token is empty.
      // Restore it using the HttpOnly refresh cookie.
      if (!token) {
        console.log("[auth] calling refreshAccessToken");
        token = await refreshAccessToken();
        console.log("[auth] refresh OK");
      }

      if (!token) {
        throw new Error("Unable to restore access token.");
      }

      // Validate the access token and retrieve the user.
      const currentUser = await authService.getCurrentUser();

      if (!mountedRef.current) return;

      setUser(currentUser);
      setStatus("authenticated");
    } catch (error) {
      console.log("[auth] restore FAILED:", error);

      if (!mountedRef.current) return;

      clearAccessToken();
      setUser(null);
      setStatus("unauthenticated");
    }
  }, []);

  // --------------------------------------------------
  // Load session only once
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
  // Handle expired sessions
  // --------------------------------------------------

  useEffect(() => {
    setAuthFailureHandler(() => {
      if (!mountedRef.current) return;

      clearAccessToken();
      setUser(null);
      setStatus("unauthenticated");
    });

    return () => {
      setAuthFailureHandler(null);
    };
  }, []);

  // --------------------------------------------------
  // Login
  // --------------------------------------------------

  const login = useCallback(async (payload: LoginPayload) => {
    const result = await authService.login(payload);

    if (!result?.accessToken) {
      throw new Error("Login response did not contain an access token.");
    }

    setAccessToken(result.accessToken);

    setUser(result.user);
    setStatus("authenticated");

    toast.success(`Welcome back, ${result.user.name}.`);
  }, []);

  // --------------------------------------------------
  // Logout
  // --------------------------------------------------

  const logout = useCallback(async () => {
    // Clear local authentication immediately.
    clearAccessToken();
    setUser(null);
    setStatus("unauthenticated");

    try {
      await authService.logout();
    } catch {
      toast.error("Sign-out request failed. Please try again.");
    }
  }, []);

  // --------------------------------------------------
  // Request OTP
  // --------------------------------------------------

  const requestOtp = useCallback(async (payload: RequestOtpPayload) => {
    const result = await authService.requestOtp(payload);

    toast.success("OTP sent successfully.");

    return result;
  }, []);

  // --------------------------------------------------
  // Verify OTP
  // --------------------------------------------------

  const verifyOtp = useCallback(
    async (payload: VerifyOtpPayload): Promise<VerifyOtpResponse> => {
      const result = await authService.verifyOtp(payload);

      if (payload.purpose === "verify_email") {
        toast.success("Email verified successfully.");
      } else {
        toast.success("OTP verified successfully.");
      }

      return result.data;
    },
    [],
  );

  // --------------------------------------------------
  // Register
  // --------------------------------------------------

  const register = useCallback(async (payload: RegisterPayload) => {
    const result = await authService.register(payload);

    toast.success("Registration successful. Please sign in.");

    return result;
  }, []);

  // --------------------------------------------------
  // Reset password
  // --------------------------------------------------

  const resetPassword = useCallback(async (payload: ResetPasswordPayload) => {
    const result = await authService.resetPassword(payload);

    toast.success("Password reset successfully.");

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
      requestOtp,
      verifyOtp,
      register,
      resetPassword,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

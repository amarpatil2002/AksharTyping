import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { toast } from "sonner";

import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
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

/**
 * Auth provider
 *
 * Responsible for:
 * - authentication state
 * - restoring authentication after refresh
 * - login
 * - logout
 * - OTP request
 * - OTP verification
 * - registration
 * - password reset
 */
export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  /**
   * Restore the authenticated user after:
   * - browser refresh
   * - application reload
   * - opening a protected route directly
   *
   * Access token is stored in sessionStorage, so it survives
   * a normal page refresh in the same browser tab.
   */
  const loadUser = useCallback(async () => {
    const accessToken = getAccessToken();

    /**
     * No access token means there is no local authenticated session.
     */
    if (!accessToken) {
      setUser(null);
      setStatus("unauthenticated");
      return;
    }

    /**
     * First try the existing access token.
     *
     * Do not clear the access token before attempting refresh.
     */
    try {
      const currentUser = await authService.getCurrentUser();

      setUser(currentUser);
      setStatus("authenticated");

      return;
    } catch {
      /**
       * Existing access token may be expired.
       * Continue with refresh-token flow.
       */
    }

    /**
     * Existing access token failed.
     * Try refreshing the session.
     */
    try {
      const refreshed = await authService.refresh();

      setAccessToken(refreshed.accessToken);

      /**
       * Load the user again after refresh.
       * /auth/me remains the source of truth for the current user.
       */
      const currentUser = await authService.getCurrentUser();

      setUser(currentUser);
      setStatus("authenticated");
    } catch {
      /**
       * Both the existing access token and refresh flow failed.
       * Clear the local session.
       */
      clearAccessToken();
      setUser(null);
      setStatus("unauthenticated");
    }
  }, []);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  /**
   * Login
   */
  const login = useCallback(async (payload: LoginPayload) => {
    const result = await authService.login(payload);

    setAccessToken(result.accessToken);
    setUser(result.user);
    setStatus("authenticated");

    toast.success(`Welcome back, ${result.user.name}.`);
  }, []);

  /**
   * Logout
   */
  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      toast.error("Sign-out request failed. Your local session was cleared.");
    } finally {
      clearAccessToken();
      setUser(null);
      setStatus("unauthenticated");
    }
  }, []);

  /**
   * Request OTP
   */
  const requestOtp = useCallback(async (payload: RequestOtpPayload) => {
    const result = await authService.requestOtp(payload);

    toast.success("OTP sent successfully.");

    return result;
  }, []);

  /**
   * Verify OTP
   */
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

  /**
   * Register
   */
  const register = useCallback(async (payload: RegisterPayload) => {
    const result = await authService.register(payload);

    toast.success("Registration successful. Please sign in.");

    return result;
  }, []);

  /**
   * Reset password
   */
  const resetPassword = useCallback(async (payload: ResetPasswordPayload) => {
    const result = await authService.resetPassword(payload);

    toast.success("Password reset successfully.");

    return result;
  }, []);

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

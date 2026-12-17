import type { ApiResponse } from "../../../shared/types/api.types";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string;
  avatarUrl: string | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export type OtpPurpose = "verify_email" | "password_reset";

export interface RequestOtpPayload {
  email: string;
  purpose: OtpPurpose;
}

export interface VerifyOtpPayload {
  email: string;
  otp: string;
  purpose?: OtpPurpose;
}

export interface ResetPasswordPayload {
  resetToken: string;
  newPassword: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: AuthUser;
}

export interface RefreshResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
}

export interface VerifyOtpResponse {
  resetToken?: string;
  emailVerified?: boolean;
}

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

// export interface AuthContextValue {
//   user: AuthUser | null;
//   status: AuthStatus;
//   login: (payload: LoginPayload) => Promise<void>;
//   logout: () => Promise<void>;
//   requestOtp: (payload: RequestOtpPayload) => Promise<unknown>;
//   verifyOtp: (payload: VerifyOtpPayload) => Promise<VerifyOtpResponse>;
//   register: (payload: RegisterPayload) => Promise<unknown>;
//   resetPassword: (payload: ResetPasswordPayload) => Promise<unknown>;
// }

export interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;

  login: (payload: LoginPayload) => Promise<LoginApiResponse>;
  logout: () => Promise<void>;

  /** True after a manual logout, until the home page is reached. */
  signedOut: boolean;
  clearSignedOut: () => void;

  updateAuthUser: (updates: Partial<AuthUser>) => void;

  requestOtp: (payload: RequestOtpPayload) => Promise<unknown>;
  verifyOtp: (payload: VerifyOtpPayload) => Promise<VerifyOtpApiResponse>;
  register: (payload: RegisterPayload) => Promise<unknown>;
  resetPassword: (payload: ResetPasswordPayload) => Promise<unknown>;
}

export type LoginApiResponse = ApiResponse<LoginResponse>;
export type RefreshApiResponse = ApiResponse<RefreshResponse>;
export type VerifyOtpApiResponse = ApiResponse<VerifyOtpResponse>;

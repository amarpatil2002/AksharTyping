import { api, plainApi } from "../../../shared/api/axios";
import type { ApiResponse } from "../../../shared/types/api.types";
import type {
  AuthUser,
  LoginPayload,
  LoginResponse,
  RefreshResponse,
  RegisterPayload,
  RequestOtpPayload,
  ResetPasswordPayload,
  VerifyOtpPayload,
  VerifyOtpResponse,
} from "../types/auth.types";

export const authService = {
  async requestOtp(payload: RequestOtpPayload) {
    const response = await plainApi.post("/api/v1/auth/request-otp", payload);
    return response.data;
  },

  async verifyOtp(
    payload: VerifyOtpPayload,
  ): Promise<ApiResponse<VerifyOtpResponse>> {
    const response = await plainApi.post<ApiResponse<VerifyOtpResponse>>(
      "/api/v1/auth/verify-otp",
      payload,
    );
    return response.data;
  },

  async register(payload: RegisterPayload) {
    const response = await plainApi.post("/api/v1/auth/register", payload);
    return response.data;
  },

  async login(payload: LoginPayload): Promise<LoginResponse> {
    const response = await plainApi.post<ApiResponse<LoginResponse>>(
      "/api/v1/auth/login",
      payload,
    );
    return response.data.data;
  },

  async resetPassword(payload: ResetPasswordPayload) {
    const response = await plainApi.post(
      "/api/v1/auth/reset-password",
      payload,
    );
    return response.data;
  },

  async refresh(): Promise<RefreshResponse> {
    const response = await plainApi.post<ApiResponse<RefreshResponse>>(
      "/api/v1/auth/refresh",
    );
    return response.data.data;
  },

  async getCurrentUser(): Promise<AuthUser> {
    const response = await api.get<ApiResponse<{ user: AuthUser }>>(
      "/api/v1/auth/profile",
    );

    return response.data.data.user;
  },

  async logout() {
    await plainApi.post("/api/v1/auth/logout");
  },
};

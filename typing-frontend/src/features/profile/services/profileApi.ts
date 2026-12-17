import { api } from "../../../shared/api/axios";

import type {
  ApiResponse,
  CandidateInfo,
  PersonalInfo,
  ProfileOverview,
  UpdateAccountPayload,
  UpdateCandidatePayload,
  UpdatePersonalPayload,
  VerifyMobilePayload,
} from "../types/profile.types";

export type PersonalProfile = PersonalInfo;
export type CandidateProfile = CandidateInfo;

const BASE_PATH = "/api/v1/user";
const PROFILE_PATH = `${BASE_PATH}/profile`;
const PERSONAL_PATH = `${PROFILE_PATH}/personal`;
const CANDIDATE_PATH = `${PROFILE_PATH}/candidate`;
const MOBILE_PATH = `${PROFILE_PATH}/mobile`;

export const profileApi = {
  async getProfile(): Promise<ProfileOverview> {
    const response = await api.get<ApiResponse<ProfileOverview>>(PROFILE_PATH);

    return response.data.data;
  },

  // PATCH /profile/account
  async updateAccount(payload: UpdateAccountPayload): Promise<string> {
    const response = await api.patch<ApiResponse<unknown>>(
      `${PROFILE_PATH}/account`,
      payload,
    );

    return response.data.message;
  },

  // GET /profile/personal
  async getPersonal(): Promise<PersonalProfile> {
    const response =
      await api.get<ApiResponse<{ personal: PersonalProfile }>>(PERSONAL_PATH);

    return response.data.data.personal;
  },

  // PATCH /profile/personal
  async updatePersonal(payload: UpdatePersonalPayload): Promise<string> {
    const response = await api.patch<ApiResponse<unknown>>(
      PERSONAL_PATH,
      payload,
    );

    return response.data.message;
  },

  // GET /profile/candidate
  async getCandidate(): Promise<CandidateProfile> {
    const response =
      await api.get<ApiResponse<{ candidate: CandidateProfile }>>(
        CANDIDATE_PATH,
      );

    return response.data.data.candidate;
  },

  // PATCH /profile/candidate
  async updateCandidate(payload: UpdateCandidatePayload): Promise<string> {
    const response = await api.patch<ApiResponse<unknown>>(
      CANDIDATE_PATH,
      payload,
    );

    return response.data.message;
  },

  // POST /profile/mobile/send-otp
  async sendMobileOtp(mobileNumber: string): Promise<string> {
    const response = await api.post<ApiResponse<unknown>>(
      `${MOBILE_PATH}/send-otp`,
      { mobileNumber },
    );

    return response.data.message;
  },

  // POST /profile/mobile/verify-otp
  async verifyMobileOtp(payload: VerifyMobilePayload): Promise<string> {
    const response = await api.post<ApiResponse<unknown>>(
      `${MOBILE_PATH}/verify-otp`,
      payload,
    );

    return response.data.message;
  },
};

// Place at: src/.../services/profileApi.ts
// NOTE: change the import below to whatever your axios instance is exported as.
import { api } from "../../../shared/api/axios";

export interface PersonalProfile {
  name: string;
  email: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  mobileNumber: string | null;
  mobileVerified: boolean;
  state: string | null;
  district: string | null;
}

interface PersonalProfileEnvelope {
  success: boolean;
  message: string;
  data: { personal: PersonalProfile };
}

export const profileApi = {
  // GET {{base_url}}/user/profile/personal
  // The name is cosmetic on the workspace, so a failure returns null instead of
  // blocking the exam.
  async getPersonal(): Promise<PersonalProfile | null> {
    try {
      const response = await api.get<PersonalProfileEnvelope>(
        "/user/profile/personal",
      );
      return response.data?.data?.personal ?? null;
    } catch {
      return null;
    }
  },
};

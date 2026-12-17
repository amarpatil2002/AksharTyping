import type { CategoryGroup } from "../../dashboard/types/typingResults.types";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type Gender = "male" | "female" | "other" | "prefer_not_to_say";

export type ProfileTab = "overview" | "personal" | "candidate";

/* -------------------------------------------------------------------------- */
/* Shared                                                                     */
/* -------------------------------------------------------------------------- */

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

/* -------------------------------------------------------------------------- */
/* GET /profile                                                               */
/* -------------------------------------------------------------------------- */

export interface ProfileUser {
  _id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  role: "user" | "admin" | string;
  status: "active" | "inactive" | "pending" | string;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  categoryGroup: CategoryGroup;
}

export interface ProfileDetails {
  _id: string;
  userId: string;
  dateOfBirth: string | null;
  gender: Gender | null;
  mobileNumber: string | null;
  mobileVerified: boolean;
  state: string | null;
  district: string | null;

  // Free-text fields
  educationQualification: string | null;
  preferredPost: string | null;
  preparationStatus: string | null;

  preferredExamIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProfileOverview {
  user: ProfileUser;
  profile: ProfileDetails;
}

/* -------------------------------------------------------------------------- */
/* GET /profile/personal                                                      */
/* -------------------------------------------------------------------------- */

export interface PersonalInfo {
  name: string;
  email: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  dateOfBirth: string | null;
  gender: Gender | null;
  mobileNumber: string | null;
  mobileVerified: boolean;
  state: string | null;
  district: string | null;
}

/* -------------------------------------------------------------------------- */
/* GET /profile/candidate                                                     */
/* -------------------------------------------------------------------------- */

export interface CandidateInfo {
  categoryGroup: CategoryGroup;
  educationQualification: string | null;
  preferredExamIds: string[];
  preferredPost: string | null;
  preparationStatus: string | null;
}

/* -------------------------------------------------------------------------- */
/* PATCH payloads                                                             */
/* -------------------------------------------------------------------------- */

// PATCH /profile/account
// Email is intentionally not editable.
export interface UpdateAccountPayload {
  name?: string;
}

// PATCH /profile/personal
export interface UpdatePersonalPayload {
  dateOfBirth?: string | null;
  gender?: Gender | null;
  mobileNumber?: string | null;
  state?: string | null;
  district?: string | null;
}

// PATCH /profile/candidate
export interface UpdateCandidatePayload {
  categoryGroup?: CategoryGroup;
  educationQualification?: string | null;
  preferredExamIds?: string[];
  preferredPost?: string | null;
  preparationStatus?: string | null;
}

/* -------------------------------------------------------------------------- */
/* Mobile verification                                                        */
/* -------------------------------------------------------------------------- */

export interface VerifyMobilePayload {
  mobileNumber: string;
  otp: string;
}

/* -------------------------------------------------------------------------- */
/* UI helpers                                                                 */
/* -------------------------------------------------------------------------- */

export interface ExamOption {
  id: string;
  label: string;
}

export interface Notice {
  type: "success" | "warning" | "error";
  message: string;
}

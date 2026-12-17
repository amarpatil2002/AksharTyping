import { createGenericContext } from "../../../shared/context/createGenericContext";
import type { ProfileOverview } from "../types/profile.types";

export interface ProfileContextValue {
  data: ProfileOverview | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export const [ProfileContext, useProfileContext] =
  createGenericContext<ProfileContextValue>("useProfile", "ProfileProvider");

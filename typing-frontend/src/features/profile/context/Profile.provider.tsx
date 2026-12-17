import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";

import { parseApiError } from "../../../utils/apiError";
import { useAuth } from "../../auth/context/useAuth";
import { profileApi } from "../services/profileApi";
import type { ProfileOverview } from "../types/profile.types";

import { ProfileContext, type ProfileContextValue } from "./Profile.context";

type ProfileState = {
  ownerId: string | null;
  data: ProfileOverview | null;
  error: string | null;
};

const EMPTY_STATE: ProfileState = { ownerId: null, data: null, error: null };

export function ProfileProvider({ children }: PropsWithChildren) {
  const { user, updateAuthUser } = useAuth();
  const userId = user?.id ?? null;

  const [state, setState] = useState<ProfileState>(EMPTY_STATE);

  // Only the latest request is allowed to update state.
  const requestRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!userId) return;

    const requestId = ++requestRef.current;

    try {
      const overview = await profileApi.getProfile();
      if (requestId !== requestRef.current) return;

      setState({ ownerId: userId, data: overview, error: null });

      // The navbar reads the auth user, so keep it in step with the profile.
      updateAuthUser({ name: overview.user.name });
    } catch (requestError) {
      if (requestId !== requestRef.current) return;

      const { message } = parseApiError(requestError);

      setState((previous) => ({
        ownerId: userId,
        data: previous.ownerId === userId ? previous.data : null,
        error: message,
      }));
    }
  }, [userId, updateAuthUser]);

  // Load on sign-in, clear on sign-out.
  useEffect(() => {
    if (userId) void refresh();
    else setState(EMPTY_STATE);

    return () => {
      requestRef.current += 1;
    };
  }, [userId, refresh]);

  // Never expose a profile that belongs to a different account.
  const isCurrent = userId !== null && state.ownerId === userId;
  const data = isCurrent ? state.data : null;
  const error = isCurrent ? state.error : null;
  // True only until the first response, so a refresh never flashes the page.
  const loading = userId !== null && !isCurrent;

  const value = useMemo<ProfileContextValue>(
    () => ({ data, loading, error, refresh }),
    [data, loading, error, refresh],
  );

  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}

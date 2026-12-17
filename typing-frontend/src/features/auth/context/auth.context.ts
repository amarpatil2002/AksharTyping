import type { AuthContextValue } from "../types/auth.types";
import { createGenericContext } from "../../../shared/context/createGenericContext";

export const [AuthContext, useAuthContext] =
  createGenericContext<AuthContextValue>("useAuth", "AuthProvider");

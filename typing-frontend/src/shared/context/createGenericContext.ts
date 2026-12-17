import { createContext, useContext } from "react";

/**
 * Generic, reusable context factory.
 *
 * Returns the Context (so a provider can render `<Context.Provider>`) and a
 * hook that throws a clear error when it is used outside that provider.
 *
 *   export const [AuthContext, useAuthContext] =
 *     createGenericContext<AuthContextValue>("useAuth", "AuthProvider");
 */
export function createGenericContext<T>(hookName: string, providerName: string) {
  const Context = createContext<T | undefined>(undefined);

  function useGenericContext(): T {
    const value = useContext(Context);

    if (value === undefined) {
      throw new Error(`${hookName} must be used inside ${providerName}`);
    }

    return value;
  }

  return [Context, useGenericContext] as const;
}

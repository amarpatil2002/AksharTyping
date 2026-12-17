import axios, {
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import { parseApiError } from "../../utils/apiError";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5000";

// --------------------------------------------------
// Access token: memory only
// --------------------------------------------------

let accessToken: string | null = null;

// Used to prevent an old refresh request from restoring
// a token after logout or a newer login.
let authVersion = 0;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string): void {
  authVersion++;
  accessToken = token;
}

export function clearAccessToken(): void {
  authVersion++;
  accessToken = null;
}

// --------------------------------------------------
// Expiry check (reads the JWT "exp" field)
// --------------------------------------------------

function isExpiringSoon(token: string, seconds = 30): boolean {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(part));
    return typeof exp === "number" && exp * 1000 - Date.now() < seconds * 1000;
  } catch {
    return false;
  }
}

// --------------------------------------------------
// Axios clients
// --------------------------------------------------

function createClient(withAuth: boolean): AxiosInstance {
  const client = axios.create({
    baseURL: API_BASE_URL,
    timeout: 15_000,
    withCredentials: true,
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (withAuth) {
    client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        let token = getAccessToken();
        const isAuthUrl = /\/auth\/(login|refresh|logout)/.test(
          config.url ?? "",
        );

        // Renew before sending if the token is about to expire.
        if (token && !isAuthUrl && isExpiringSoon(token)) {
          try {
            token = await refreshAccessToken();
          } catch {
            // Use whatever token is current; the 401 handler deals with failures.
            token = getAccessToken();
          }
        }

        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
      },
    );
  }

  return client;
}

export const api = createClient(true);
export const plainApi = createClient(false);

// --------------------------------------------------
// Refresh token: single-flight
// --------------------------------------------------

let refreshPromise: Promise<string> | null = null;

export function refreshAccessToken(): Promise<string> {
  if (refreshPromise) {
    return refreshPromise;
  }

  const requestVersion = authVersion;

  refreshPromise = plainApi
    .post<{ data: { accessToken: string } }>("/api/v1/auth/refresh")
    .then((response) => {
      const token = response.data?.data?.accessToken;

      if (!token) {
        throw new Error("Refresh response did not contain an access token.");
      }

      // Do not allow an old refresh request to overwrite
      // a newer login or logout.
      if (requestVersion !== authVersion) {
        throw new Error("Authentication state changed.");
      }

      accessToken = token;

      return token;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

// --------------------------------------------------
// Authentication failure handler
// --------------------------------------------------

let authFailureHandler: (() => void) | null = null;

export function setAuthFailureHandler(handler: (() => void) | null): void {
  authFailureHandler = handler;
}

// --------------------------------------------------
// Response interceptor: automatic token refresh
// --------------------------------------------------

type RetriableRequest = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

api.interceptors.response.use(
  (response) => response,

  async (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.config) {
      throw error;
    }

    const original = error.config as RetriableRequest;

    // Only handle 401 responses.
    if (error.response?.status !== 401) {
      throw error;
    }

    // Never retry the same request more than once.
    if (original._retry) {
      throw error;
    }

    // Do not refresh for authentication endpoints.
    const url = original.url ?? "";

    if (
      url.includes("/auth/login") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/logout")
    ) {
      throw error;
    }

    original._retry = true;

    try {
      const token = await refreshAccessToken();

      original.headers.Authorization = `Bearer ${token}`;

      // Retry original request using the new access token.
      return api(original);
    } catch (refreshError) {
      // Only consider the session expired when the server
      // actually responds with an error.
      if (axios.isAxiosError(refreshError) && refreshError.response) {
        clearAccessToken();
        authFailureHandler?.();
      }

      throw error;
    }
  },
);

// --------------------------------------------------
// API error messages
// --------------------------------------------------

export function getApiErrorMessage(error: unknown): string {
  // parseApiError already covers timeouts, no-connection and server messages.
  return parseApiError(error).message;
}

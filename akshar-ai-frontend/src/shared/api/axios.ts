import axios, {
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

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
    client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
      const token = getAccessToken();

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      return config;
    });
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
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;

    if (
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
    ) {
      return data.message;
    }

    if (error.code === "ECONNABORTED") {
      return "The request timed out. Please try again.";
    }

    if (!error.response) {
      return "Unable to connect to the server. Please check your internet connection.";
    }
  }

  return "Something went wrong. Please try again.";
}

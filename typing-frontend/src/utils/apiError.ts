export type FieldErrors = Record<string, string>;

export interface ParsedApiError {
  /** General message, e.g. "Invalid email or password." */
  message: string;
  /** Per-field messages, e.g. { email: "Email is not valid" } */
  fieldErrors: FieldErrors;
  /** HTTP status, undefined when the server was not reached. */
  status?: number;
}

function toText(value: unknown): string {
  if (typeof value === "string") return value;

  if (Array.isArray(value)) {
    return value.map(toText).find(Boolean) ?? "";
  }

  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return toText(o.message ?? o.error ?? o.msg);
  }

  return "";
}

/**
 * Accepts every common validation shape:
 *   { email: "msg" }                      { email: ["msg"] }
 *   [{ field: "email", error: "msg" }]    [{ field: "email", message: "msg" }]
 *   [{ path: ["email"], message: "msg" }]
 */
function extractFieldErrors(value: unknown): FieldErrors {
  const result: FieldErrors = {};

  if (Array.isArray(value)) {
    for (const item of value) {
      if (!item || typeof item !== "object") continue;

      const o = item as Record<string, unknown>;
      const field =
        typeof o.field === "string"
          ? o.field
          : Array.isArray(o.path)
            ? String(o.path[0] ?? "")
            : typeof o.path === "string"
              ? o.path
              : "";
      const message = toText(o.error ?? o.message ?? o.msg);

      if (field && message && !result[field]) {
        result[field] = message;
      }
    }
  } else if (value && typeof value === "object") {
    for (const [field, raw] of Object.entries(value)) {
      const message = toText(raw);
      if (message) result[field] = message;
    }
  }

  return result;
}

function statusMessage(status?: number): string {
  switch (status) {
    case 400:
    case 422:
      return "Please check the details you entered and try again.";
    case 401:
      return "Your session has expired. Please sign in again.";
    case 403:
      return "You do not have permission to do this.";
    case 404:
      return "We could not find what you were looking for.";
    case 408:
      return "The request timed out. Please try again.";
    case 429:
      return "Too many attempts. Please wait a moment and try again.";
    default:
      return status !== undefined && status >= 500
        ? "The server ran into a problem. Please try again shortly."
        : "Something went wrong. Please try again.";
  }
}

/**
 * Reads `{ success:false, message, validation }` from an Axios error.
 * Also copes with interceptors that reject with the response body itself
 * or with a plain Error.
 */
export function parseApiError(error: unknown): ParsedApiError {
  const e = error as {
    message?: unknown;
    code?: unknown;
    isAxiosError?: boolean;
    response?: { status?: number; data?: unknown };
  } | null;

  const status = e?.response?.status;
  const raw = e?.response ? e.response.data : error;
  const body =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const fieldErrors = extractFieldErrors(
    body.validation ?? body.errors ?? body.fieldErrors,
  );

  let message =
    toText(body.message ?? body.error ?? body.msg) ||
    (typeof raw === "string" && !raw.trimStart().startsWith("<") ? raw : "") ||
    Object.values(fieldErrors)[0] ||
    "";

  if (!message && e?.code === "ECONNABORTED") {
    message = "The request timed out. Please try again.";
  }

  if (!message && typeof e?.message === "string" && !e.isAxiosError) {
    message = e.message;
  }

  if (!message) {
    if (e?.response) {
      message = statusMessage(status);
    } else {
      message =
        "Unable to connect to the server. Please check your internet connection.";
    }
  }

  return { message, fieldErrors, status };
}

/** Network failures and 5xx errors are worth a toast as well. */
export function isServerOrNetworkError(status?: number) {
  return status === undefined || status >= 500;
}

/**
 * Reads `message` from a success body `{ success: true, message }`.
 * Works with either the response body or a full Axios response
 * (`response.data.message`). Falls back to the given text.
 */
export function getApiSuccessMessage(response: unknown, fallback: string) {
  const body =
    response && typeof response === "object"
      ? (response as Record<string, unknown>)
      : {};

  const data =
    body.data && typeof body.data === "object"
      ? (body.data as Record<string, unknown>)
      : undefined;

  if (typeof body.message === "string" && body.message) return body.message;
  if (typeof data?.message === "string" && data.message) return data.message;

  return fallback;
}

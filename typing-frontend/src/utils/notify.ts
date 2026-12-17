import { toast } from "sonner";

import {
  getApiSuccessMessage,
  parseApiError,
  type FieldErrors,
  type ParsedApiError,
} from "./apiError";

/**
 * THE ONE place that shows toasts.
 * Every feature imports `notify` (or `handleFormError`) from here instead of
 * importing "sonner" directly, so text, theme and de-duplication stay the same
 * everywhere.
 *
 * A toast id equal to its message means the same message never stacks twice.
 */

type SuccessInput = unknown;

function toMessage(input: unknown, fallback: string): string {
  if (typeof input === "string") return input.trim() || fallback;
  return getApiSuccessMessage(input, fallback);
}

export const notify = {
  /** string, or an API response `{ message }` / Axios response. */
  success(input: SuccessInput, fallback = "Done.") {
    const message = toMessage(input, fallback);
    toast.success(message, { id: `success:${message}` });
    return message;
  },

  /** string, or anything thrown by a request (Axios error, Error, body). */
  error(input: unknown, fallback = "Something went wrong. Please try again.") {
    const message =
      typeof input === "string"
        ? input.trim() || fallback
        : parseApiError(input).message || fallback;
    toast.error(message, { id: `error:${message}` });
    return message;
  },

  warning(message: string) {
    toast.warning(message, { id: `warning:${message}` });
    return message;
  },

  info(message: string) {
    toast.info(message, { id: `info:${message}` });
    return message;
  },

  dismiss(id?: string | number) {
    toast.dismiss(id);
  },
};

type FormErrorOptions = {
  /** Fields that really exist in the form. Others are shown in a toast. */
  fields?: readonly string[];
  /** Receives the per-field messages that belong under inputs. */
  setFieldErrors?: (errors: FieldErrors) => void;
  /** Message used when the server sends nothing readable. */
  fallback?: string;
};

/**
 * One handler for every failed form request.
 *
 *  - Server validation (per field)        -> inline under the matching input
 *  - Field errors the form does not have  -> toast (never lost)
 *  - Everything else (401, 500, network)  -> toast
 */
export function handleFormError(
  error: unknown,
  { fields, setFieldErrors, fallback }: FormErrorOptions = {},
): ParsedApiError {
  const parsed = parseApiError(error);

  const inline: FieldErrors = {};
  const orphan: string[] = [];

  for (const [field, message] of Object.entries(parsed.fieldErrors)) {
    if (setFieldErrors && (!fields || fields.includes(field))) {
      inline[field] = message;
    } else {
      orphan.push(message);
    }
  }

  const hasInline = Object.keys(inline).length > 0;

  if (hasInline) setFieldErrors?.(inline);

  if (!hasInline || orphan.length > 0) {
    notify.error(orphan[0] ?? parsed.message, fallback);
  }

  return parsed;
}

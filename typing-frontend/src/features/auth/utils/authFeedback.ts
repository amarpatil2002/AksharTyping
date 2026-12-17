import { notify } from "../../../utils/notify";
import { getApiSuccessMessage } from "../../../utils/apiError";

/** Show only a success message supplied by the API; avoid duplicate fallbacks. */
export function toastAuthSuccess(response: unknown): string {
  const message = getApiSuccessMessage(response, "");
  if (message) notify.success(message);
  return message;
}

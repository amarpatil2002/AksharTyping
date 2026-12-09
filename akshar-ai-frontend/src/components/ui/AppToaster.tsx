import { Toaster } from "sonner";

/**
 * The ONE toaster for the whole app (mount it once, e.g. in App.tsx).
 * richColors => toast.success is green, toast.error is red.
 */
export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      richColors
      closeButton
      duration={4000}
      offset={16}
    />
  );
}

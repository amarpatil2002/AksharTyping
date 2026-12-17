import { Toaster } from "sonner";
import { Check, X } from "lucide-react";

export function AppToaster() {
  return (
    <Toaster
      position="bottom-right"
      theme="light"
      closeButton
      duration={4000}
      offset={{ bottom: 40, right: 16 }}
      mobileOffset={{ bottom: 32, left: 16, right: 16 }}
      visibleToasts={3}
      icons={{
        success: <Check size={16} strokeWidth={3} />,
        info: <span aria-hidden="true">i</span>,
        warning: <span aria-hidden="true">!</span>,
        error: <X size={16} strokeWidth={3} />,
      }}
    />
  );
}

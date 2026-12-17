import { useEffect, type ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";

// ============================================================================
// COMMON REUSABLE MODAL COMPONENT
// Use anywhere in Akshar AI for Login, Register, OTP, Custom Passages, or Forms.
// ============================================================================

export interface CommonModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  icon?: LucideIcon;
  maxWidthClass?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function CommonModal({
  open,
  onClose,
  title,
  subtitle,
  eyebrow,
  icon: Icon,
  maxWidthClass = "max-w-md",
  children,
  footer,
}: CommonModalProps) {
  // Close on Escape key & lock background scroll while open
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      {/* Modal Card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="common-modal-title"
        className={`relative w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            {Icon && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                <Icon className="h-4 w-4" />
              </span>
            )}

            <div>
              {eyebrow && (
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  {eyebrow}
                </p>
              )}

              <h3
                id="common-modal-title"
                className="text-base font-extrabold text-slate-900"
              >
                {title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Optional Subtitle */}
        {subtitle && (
          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            {subtitle}
          </p>
        )}

        {/* Body */}
        <div className="mt-4">{children}</div>

        {/* Optional Footer */}
        {footer && (
          <div className="mt-5 border-t border-slate-100 pt-3.5 text-center text-xs text-slate-600">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

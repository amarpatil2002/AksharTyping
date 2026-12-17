import { AlertCircle, CheckCircle2, Info } from "lucide-react";

type AlertProps = {
  message: string;
  variant?: "error" | "success" | "info";
};

export function Alert({ message, variant = "error" }: AlertProps) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-700",
    success: "border-emerald-200 bg-emerald-50 text-emerald-700",
    info: "border-indigo-200 bg-indigo-50 text-indigo-700"
  };

  const Icon = { error: AlertCircle, success: CheckCircle2, info: Info }[variant];

  return (
    <div className={`flex items-start gap-3 rounded-xl border p-3 text-sm ${styles[variant]}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

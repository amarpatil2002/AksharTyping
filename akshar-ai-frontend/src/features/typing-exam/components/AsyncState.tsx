import { AlertCircle, LoaderCircle } from "lucide-react";

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-sm font-semibold text-slate-500">
      <LoaderCircle className="h-7 w-7 animate-spin text-violet-600" />
      {label}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
      <AlertCircle className="mx-auto h-7 w-7 text-rose-600" />
      <p className="mt-3 text-sm font-bold text-rose-800">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-lg bg-rose-700 px-4 py-2 text-xs font-bold text-white"
        >
          Try again
        </button>
      )}
    </div>
  );
}

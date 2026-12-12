import { useEffect, useState } from "react";

type RouteLoadingProps = {
  /** Wait this long before showing anything. Fast loads never flash a spinner. */
  delayMs?: number;
  /** Use for routes that sit outside a layout (no navbar above). */
  fullScreen?: boolean;
};

export function RouteLoading({
  delayMs = 200,
  fullScreen = false,
}: RouteLoadingProps) {
  const [visible, setVisible] = useState(delayMs === 0);

  useEffect(() => {
    if (delayMs === 0) return;
    const id = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(id);
  }, [delayMs]);

  const height = fullScreen ? "min-h-screen" : "min-h-[60vh]";

  // Keep the space reserved so the page does not jump, but show nothing yet.
  if (!visible) return <div className={height} aria-hidden="true" />;

  return (
    <div
      className={`flex ${height} items-center justify-center bg-[#f6f9ff] px-6`}
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-4">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        <p className="text-sm font-semibold text-slate-500">Loading page...</p>
      </div>
    </div>
  );
}

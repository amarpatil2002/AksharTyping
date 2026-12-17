import { useEffect, useState } from "react";

import {
  AuthModalSkeleton,
  PageSkeleton,
} from "../ui/Skeleton";

type RouteLoadingProps = {
  /** Wait this long before showing anything. Fast loads never flash a skeleton. */
  delayMs?: number;
  /** Use for routes that sit outside a layout (the login / register screens). */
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

  // Auth screens: the same modal shape that will appear, so nothing jumps.
  if (fullScreen) {
    return (
      <div className="auth-shell min-h-screen">
        <AuthModalSkeleton />
      </div>
    );
  }

  return <PageSkeleton />;
}

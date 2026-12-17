import type { ReactNode } from "react";

/**
 * Soft entrance for content that replaces a skeleton once API data arrives.
 * Wrap only the loaded content, e.g. `{loading ? <Skeleton/> : <FadeIn>..</FadeIn>}`.
 * Respects "reduce motion".
 */
export function FadeIn({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`animate-fade-in motion-reduce:animate-none ${className}`}>
      {children}
    </div>
  );
}

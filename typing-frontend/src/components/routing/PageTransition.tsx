import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * Fades + slides in after every router location change, including query/hash
 * changes and Back/Forward navigation. Scrolls to the top on forward route
 * navigation, while preserving position for history and hash navigation.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const previousPathname = useRef(location.pathname);
  const pathChanged = previousPathname.current !== location.pathname;
  previousPathname.current = location.pathname;

  return (
    <ContentTransition
      transitionKey={location.key}
      scrollTop={
        pathChanged && navigationType !== "POP" && !location.hash
      }
    >
      {children}
    </ContentTransition>
  );
}

/** Shared entrance transition for route pages and in-page view changes. */
export function ContentTransition({
  transitionKey,
  children,
  scrollTop = false,
  className = "",
}: {
  transitionKey: string;
  children: ReactNode;
  scrollTop?: boolean;
  className?: string;
}) {
  return (
    <Fade
      key={transitionKey}
      transitionKey={transitionKey}
      scrollTop={scrollTop}
      className={className}
    >
      {children}
    </Fade>
  );
}

function Fade({
  children,
  transitionKey,
  scrollTop,
  className,
}: {
  children: ReactNode;
  transitionKey: string;
  scrollTop: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (scrollTop) window.scrollTo({ top: 0, left: 0 });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const animation = containerRef.current?.animate(
      [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      {
        duration: 360,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    );

    return () => animation?.cancel();
  }, [transitionKey, scrollTop]);

  return (
    <div
      ref={containerRef}
      className={className}
    >
      {children}
    </div>
  );
}

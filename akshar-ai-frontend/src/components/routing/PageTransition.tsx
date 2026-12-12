import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * Fades + slides every page in. Keyed by pathname, so each page change plays
 * the animation once (query-string changes such as ?tab=passages do not).
 * Also scrolls to the top on normal navigation (not on Back/Forward, and not
 * for #hash links).
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();

  return (
    <Fade key={pathname} scrollTop={navigationType !== "POP" && !hash}>
      {children}
    </Fade>
  );
}

function Fade({
  children,
  scrollTop,
}: {
  children: ReactNode;
  scrollTop: boolean;
}) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (scrollTop) window.scrollTo({ top: 0, left: 0 });
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, [scrollTop]);

  return (
    <div
      className={`transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none ${
        shown ? "translate-y-0 opacity-100" : "translate-y-1.5 opacity-0"
      }`}
    >
      {children}
    </div>
  );
}

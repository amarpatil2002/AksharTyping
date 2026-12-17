import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Chart, registerables, type ChartConfiguration } from "chart.js";
import { ROUTES } from "../../../app/config/routes";
import { parseApiError } from "../../../utils/apiError";
import { DashboardSkeleton } from "../../../components/ui/Skeleton";

Chart.register(...registerables);
Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
Chart.defaults.color = "#64748B";

export const PATHS = {
  dashboard: ROUTES.dashboard,
  history: ROUTES.results,
  result: ROUTES.resultById,
  newTest: ROUTES.typingExams,
  resume: ROUTES.typingTest,
};

export const CARD = "bg-white rounded-2xl border border-slate-200 shadow-2xs";

export const num = (v: number | null | undefined, digits = 2) =>
  v == null
    ? "—"
    : v.toLocaleString("en-IN", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
export const int = (v: number | null | undefined) =>
  v == null ? "—" : Math.round(v).toLocaleString("en-US");
export const pct = (v: number | null | undefined, digits = 2) =>
  v == null ? "—" : `${num(v, digits)}%`;
export const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
export const shortDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });

export function expiresIn(expiresAt: string | null): string {
  if (!expiresAt) return "";
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return "Expired";
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 24) return `${Math.floor(hours / 24)}d left`;
  return hours >= 1 ? `${hours}h left` : `${Math.ceil(ms / 60_000)}m left`;
}

/** Green / red / neutral text colour for a pass flag that may be null. */
export const passText = (
  passed: boolean | null | undefined,
  neutral = "text-slate-900",
) => (passed == null ? neutral : passed ? "text-emerald-700" : "text-rose-700");

export function useAsync<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{
    data: T | null;
    error: string | null;
    loading: boolean;
    key: string;
  }>({
    data: null,
    error: null,
    loading: true,
    key,
  });
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    loadRef.current().then(
      (data) => active && setState({ data, error: null, loading: false, key }),
      (e: unknown) =>
        active &&
        setState({
          data: null,
          error: parseApiError(e).message,
          loading: false,
          key,
        }),
    );
    return () => {
      active = false;
    };
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}

export function ChartCanvas({
  config,
  className = "h-60",
}: {
  config: ChartConfiguration;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, config);
    return () => chart.destroy();
  }, [config]);
  return (
    <div className={`relative w-full ${className}`}>
      <canvas ref={ref} />
    </div>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased font-['Inter','Noto_Sans_Devanagari',system-ui,sans-serif]">
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {children}
      </main>
    </div>
  );
}

export function Status({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string | null;
  retry: () => void;
}) {
  // While loading, show the shape of the page instead of a text line.
  if (loading && !error) return <DashboardSkeleton />;

  return (
    <div
      className={`${CARD} p-12 text-center text-sm text-slate-500`}
      role="status"
    >
      {error ? (
        <>
          <p className="font-semibold text-slate-800">
            Could not load this page
          </p>
          <p className="text-xs mt-1">{error}</p>
          <button
            onClick={retry}
            className="mt-4 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
          >
            Try again
          </button>
        </>
      ) : (
        "Nothing to show."
      )}
    </div>
  );
}

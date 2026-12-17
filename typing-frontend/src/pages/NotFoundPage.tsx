import { Link } from "react-router-dom";
import { ROUTES } from "../app/config/routes";

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-5">
      <div className="text-center text-white">
        <p className="text-7xl font-black text-indigo-500">404</p>
        <h1 className="mt-3 text-2xl font-black">Page not found</h1>
        <p className="mt-2 text-sm text-slate-400">
          The page you requested does not exist.
        </p>
        <Link
          to={ROUTES.typingExams}
          className="mt-6 inline-flex rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-950"
        >
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}

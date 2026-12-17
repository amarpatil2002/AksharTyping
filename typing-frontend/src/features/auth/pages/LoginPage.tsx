import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LockKeyhole } from "lucide-react";
import { ROUTES } from "../../../app/config/routes";
import {
  AuthFooter,
  AuthHeader,
  AuthLayout,
} from "../../../components/layout/AuthLayout";
import { Alert } from "../../../components/ui/Alert";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { useAuth } from "../context/useAuth";
import { getZodFieldErrors, loginSchema } from "../validation/auth.validation";
import { parseApiError } from "../../../utils/apiError";
import { notify } from "../../../utils/notify";
import { getRedirectTarget } from "../../../components/routing/SafeRedirect";
import { toastAuthSuccess } from "../utils/authFeedback";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const state = location.state as { from?: string; message?: string } | null;
  // Same rule as PublicRoute: router state first, then ?redirect= in the URL.
  const from = getRedirectTarget(location);
  // Keep the return page when the user moves to register / forgot password.
  const keepFrom = state?.from ? { from: state.from } : undefined;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFieldErrors({});

    const validation = loginSchema.safeParse({ email, password });

    // Frontend validation → inline only
    if (!validation.success) {
      setFieldErrors(getZodFieldErrors(validation.error));
      return;
    }

    setLoading(true);

    try {
      const response: unknown = await login(validation.data);
      toastAuthSuccess(response);
      navigate(from, { replace: true });
    } catch (requestError) {
      const parsed = parseApiError(requestError);

      if (Object.keys(parsed.fieldErrors).length > 0) {
        // Backend field validation → inline under the field
        setFieldErrors(parsed.fieldErrors);
      } else {
        // General API message → red toast (top-right)
        notify.error(parsed.message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <AuthHeader
        icon={LockKeyhole}
        eyebrow="Welcome back"
        title="Sign in to your account"
        subtitle="Continue your government exam typing preparation."
      />

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {state?.message && <Alert message={state.message} variant="success" />}

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldErrors((current) => ({
              ...current,
              email: "",
            }));
          }}
          error={fieldErrors.email}
          required
        />

        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setFieldErrors((current) => ({
              ...current,
              password: "",
            }));
          }}
          error={fieldErrors.password}
          required
        />

        <div className="flex justify-end">
          <Link
            to={ROUTES.forgotPassword}
            state={keepFrom}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 hover:underline hover:underline-offset-4"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          loading={loading}
          className="w-full shadow-lg shadow-indigo-600/25"
        >
          Sign in
        </Button>
      </form>

      <AuthFooter>
        Don't have an account?{" "}
        <Link
          to={ROUTES.register}
          state={keepFrom}
          className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline hover:underline-offset-4"
        >
          Create account
        </Link>
      </AuthFooter>
    </AuthLayout>
  );
}

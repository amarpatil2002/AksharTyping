import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ROUTES } from "../../../app/config/routes";
import { AuthLayout } from "../../../components/layout/AuthLayout";
import { Alert } from "../../../components/ui/Alert";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { getApiErrorMessage } from "../../../shared/api/axios";
import { useAuth } from "../context/useAuth";
import {
  getApiFieldErrors,
  getZodFieldErrors,
  loginSchema,
} from "../validation/auth.validation";
import { toast } from "sonner";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const state = location.state as { from?: string; message?: string } | null;
  const from = state?.from ?? ROUTES.dashboard;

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
      await login(validation.data);
      navigate(from, { replace: true });
    } catch (requestError) {
      const apiFieldErrors = getApiFieldErrors(requestError);

      if (Object.keys(apiFieldErrors).length > 0) {
        // Backend field validation → inline only
        setFieldErrors(apiFieldErrors);
      } else {
        // Backend/general/server/network error → Sonner only
        toast.error(getApiErrorMessage(requestError));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div>
        <p className="text-sm font-semibold text-blue-600">Welcome back</p>
        <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
          Sign in to your account
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Continue your government exam typing preparation.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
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
            className="text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" loading={loading} className="w-full">
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Don't have an account?{" "}
        <Link
          to={ROUTES.register}
          className="font-bold text-blue-600 hover:text-blue-700"
        >
          Create account
        </Link>
      </p>
    </AuthLayout>
  );
}

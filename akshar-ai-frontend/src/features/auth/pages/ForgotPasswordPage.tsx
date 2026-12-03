import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ROUTES } from "../../../app/config/routes";
import { AuthLayout } from "../../../components/layout/AuthLayout";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { getApiErrorMessage } from "../../../shared/api/axios";
import { useAuth } from "../context/useAuth";
import { emailSchema, getApiFieldErrors } from "../validation/auth.validation";

export function ForgotPasswordPage() {
  const { requestOtp } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFieldError("");

    const validation = emailSchema.safeParse(email);

    // Frontend validation → inline only
    if (!validation.success) {
      setFieldError(
        validation.error.issues[0]?.message ?? "Invalid email address",
      );
      return;
    }

    setLoading(true);

    try {
      await requestOtp({
        email: validation.data,
        purpose: "password_reset",
      });

      navigate(ROUTES.verifyOtp, {
        replace: true,
        state: {
          email: validation.data,
          purpose: "password_reset",
          returnTo: ROUTES.forgotPassword,
        },
      });
    } catch (requestError) {
      const apiFieldErrors = getApiFieldErrors(requestError);

      if (Object.keys(apiFieldErrors).length > 0) {
        // Backend field validation → inline only
        if (apiFieldErrors.email) {
          setFieldError(apiFieldErrors.email);
        }
      } else {
        // Backend/general error → Sonner only
        toast.error(getApiErrorMessage(requestError));
      }
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthLayout>
      <div>
        <p className="text-sm font-semibold text-blue-600">Account recovery</p>
        <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
          Reset your password
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          We'll send a verification code to your registered email.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldError("");
          }}
          error={fieldError}
          required
        />
        <Button type="submit" loading={loading} className="w-full">
          Send verification code
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Remember your password?{" "}
        <Link
          to={ROUTES.login}
          className="font-bold text-blue-600 hover:text-blue-700"
        >
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}

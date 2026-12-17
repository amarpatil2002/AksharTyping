import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail } from "lucide-react";
import { notify } from "../../../utils/notify";
import { ROUTES } from "../../../app/config/routes";
import {
  AuthFooter,
  AuthHeader,
  AuthLayout,
} from "../../../components/layout/AuthLayout";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { useAuth } from "../context/useAuth";
import { emailSchema } from "../validation/auth.validation";
import { parseApiError } from "../../../utils/apiError";
import { toastAuthSuccess } from "../utils/authFeedback";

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
      const response: unknown = await requestOtp({
        email: validation.data,
        purpose: "password_reset",
      });

      toastAuthSuccess(response);

      navigate(ROUTES.verifyOtp, {
        replace: true,
        state: {
          email: validation.data,
          purpose: "password_reset",
          returnTo: ROUTES.forgotPassword,
        },
      });
    } catch (requestError) {
      const parsed = parseApiError(requestError);

      if (Object.keys(parsed.fieldErrors).length > 0) {
        // Backend field validation → inline under the field
        if (parsed.fieldErrors.email) {
          setFieldError(parsed.fieldErrors.email);
        } else {
          notify.error(parsed.message);
        }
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
        icon={Mail}
        eyebrow="Account recovery"
        title="Reset your password"
        subtitle="We'll send a verification code to your registered email."
      />

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
        <Button
          type="submit"
          loading={loading}
          className="w-full shadow-lg shadow-indigo-600/25"
        >
          Send verification code
        </Button>
      </form>

      <AuthFooter>
        Remember your password?{" "}
        <Link
          to={ROUTES.login}
          className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline hover:underline-offset-4"
        >
          Back to sign in
        </Link>
      </AuthFooter>
    </AuthLayout>
  );
}

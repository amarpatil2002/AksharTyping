import { useState } from "react";
import {
  createSearchParams,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { ROUTES } from "../../../app/config/routes";
import {
  AuthFooter,
  AuthHeader,
  AuthLayout,
} from "../../../components/layout/AuthLayout";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { useAuth } from "../context/useAuth";
import {
  getZodFieldErrors,
  verifyOtpSchema,
} from "../validation/auth.validation";
import { getApiSuccessMessage, parseApiError } from "../../../utils/apiError";
import type { OtpPurpose } from "../types/auth.types";

interface VerifyOtpLocationState {
  email?: string;
  purpose?: OtpPurpose;
  returnTo?: string;
}

const VERIFIED_EMAIL_KEY = "akshar_registration_email_verified";
const PENDING_EMAIL_KEY = "akshar_registration_email";

export function VerifyOtpPage() {
  const { verifyOtp, requestOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as VerifyOtpLocationState | null;
  const purpose = state?.purpose ?? "verify_email";

  const [email, setEmail] = useState(
    state?.email ?? sessionStorage.getItem(PENDING_EMAIL_KEY) ?? "",
  );
  const [otp, setOtp] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFieldErrors({});

    const validation = verifyOtpSchema.safeParse({
      email,
      otp,
      purpose,
    });

    // Frontend validation → inline only
    if (!validation.success) {
      setFieldErrors(getZodFieldErrors(validation.error));
      return;
    }

    setLoading(true);

    try {
      const result = await verifyOtp(validation.data);
      toast.success(getApiSuccessMessage(result, "Verification successful."));

      if (purpose === "verify_email") {
        sessionStorage.setItem(VERIFIED_EMAIL_KEY, validation.data.email);
        sessionStorage.setItem(PENDING_EMAIL_KEY, validation.data.email);

        navigate(ROUTES.register, {
          replace: true,
          state: {
            email: validation.data.email,
            emailVerified: true,
          },
        });

        return;
      }

      const resetToken = result?.resetToken;

      if (!resetToken) {
        const message = "Password reset token was not received.";
        toast.error(message);
        return;
      }

      // Token goes in the URL: /reset-password?token=...
      navigate(
        {
          pathname: ROUTES.resetPassword,
          search: createSearchParams({ token: resetToken }).toString(),
        },
        { replace: true },
      );
    } catch (requestError) {
      const parsed = parseApiError(requestError);

      if (Object.keys(parsed.fieldErrors).length > 0) {
        // Backend field validation → inline under the field
        setFieldErrors(parsed.fieldErrors);
      } else {
        // General API message → red toast (top-right)
        toast.error(parsed.message);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    const validation = verifyOtpSchema.shape.email.safeParse(email);

    // Frontend validation → inline only
    if (!validation.success) {
      setFieldErrors({
        email: validation.error.issues[0]?.message ?? "Invalid email address",
      });
      return;
    }

    setResending(true);

    try {
      const response: unknown = await requestOtp({
        email: validation.data,
        purpose,
      });
      toast.success(getApiSuccessMessage(response, "Verification code sent."));

      setOtp("");
    } catch (requestError) {
      const parsed = parseApiError(requestError);

      if (Object.keys(parsed.fieldErrors).length > 0) {
        // Backend field validation → inline under the field
        setFieldErrors(parsed.fieldErrors);
      } else {
        // General API message → red toast (top-right)
        toast.error(parsed.message);
      }
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthLayout>
      <AuthHeader
        icon={MailCheck}
        eyebrow={
          purpose === "password_reset"
            ? "Password recovery"
            : "Email verification"
        }
        title="Verify your OTP"
        subtitle="Enter the verification code sent to your email address."
      />

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldErrors((current) => ({ ...current, email: "" }));
          }}
          disabled={true}
          error={fieldErrors.email}
          required
        />

        <Input
          label="Verification code"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="Enter 6-digit OTP"
          value={otp}
          onChange={(event) => {
            setOtp(event.target.value.replace(/\D/g, "").slice(0, 6));
            setFieldErrors((current) => ({ ...current, otp: "" }));
          }}
          maxLength={6}
          error={fieldErrors.otp}
          required
        />

        <Button
          type="submit"
          loading={loading}
          disabled={otp.length !== 6}
          className="w-full shadow-lg shadow-blue-600/25"
        >
          Verify code
        </Button>
      </form>

      <button
        type="button"
        onClick={handleResend}
        disabled={resending}
        className="mt-4 w-full text-center text-sm font-bold text-blue-600 hover:text-blue-700 hover:underline hover:underline-offset-4 disabled:opacity-50"
      >
        {resending ? "Sending..." : "Resend OTP"}
      </button>

      <AuthFooter>
        <Link
          to={
            purpose === "verify_email" ? ROUTES.register : ROUTES.forgotPassword
          }
          className="font-bold text-blue-600 hover:text-blue-700 hover:underline hover:underline-offset-4"
        >
          Go back
        </Link>
      </AuthFooter>
    </AuthLayout>
  );
}

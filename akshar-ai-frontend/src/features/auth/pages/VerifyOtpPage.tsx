import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ROUTES } from "../../../app/config/routes";
import { AuthLayout } from "../../../components/layout/AuthLayout";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { getApiErrorMessage } from "../../../shared/api/axios";
import { useAuth } from "../context/useAuth";
import {
  getApiFieldErrors,
  getZodFieldErrors,
  verifyOtpSchema,
} from "../validation/auth.validation";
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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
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
        setError(message);
        toast.error(message);
        return;
      }

      navigate(ROUTES.resetPassword, {
        replace: true,
        state: {
          resetToken,
          email: validation.data.email,
        },
      });
    } catch (requestError) {
      const apiFieldErrors = getApiFieldErrors(requestError);

      if (Object.keys(apiFieldErrors).length > 0) {
        // Backend field validation → inline only
        setFieldErrors(apiFieldErrors);
      } else {
        // Backend/general/server/network error → Sonner only
        const errorMessage = getApiErrorMessage(requestError);
        setError(errorMessage);
        toast.error(errorMessage);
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
      await requestOtp({
        email: validation.data,
        purpose,
      });

      setOtp("");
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
      setResending(false);
    }
  }

  return (
    <AuthLayout>
      <div>
        <p className="text-sm font-semibold text-blue-600">
          {purpose === "password_reset"
            ? "Password recovery"
            : "Email verification"}
        </p>
        <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
          Verify your OTP
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Enter the verification code sent to your email address.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldErrors((current) => ({ ...current, email: "" }));
          }}
          disabled={purpose === "verify_email"}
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
          className="w-full"
        >
          Verify code
        </Button>
      </form>

      <button
        type="button"
        onClick={handleResend}
        disabled={resending}
        className="mt-5 w-full text-center text-sm font-bold text-blue-600 hover:text-blue-700 disabled:opacity-50"
      >
        {resending ? "Sending..." : "Resend OTP"}
      </button>

      <p className="mt-6 text-center text-sm text-slate-500">
        <Link
          to={
            purpose === "verify_email" ? ROUTES.register : ROUTES.forgotPassword
          }
          className="font-bold text-blue-600 hover:text-blue-700"
        >
          Go back
        </Link>
      </p>
    </AuthLayout>
  );
}

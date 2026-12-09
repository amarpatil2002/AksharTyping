import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { KeyRound, LinkIcon } from "lucide-react";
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
  resetPasswordSchema,
} from "../validation/auth.validation";
import { getApiSuccessMessage, parseApiError } from "../../../utils/apiError";

export function ResetPasswordPage() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();

  // The reset token travels in the URL: /reset-password?token=...
  const [searchParams] = useSearchParams();
  const resetToken = searchParams.get("token")?.trim() ?? "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFieldErrors({});

    const validation = resetPasswordSchema.safeParse({
      resetToken,
      newPassword,
      confirmPassword,
    });

    // Frontend validation → inline only
    if (!validation.success) {
      const errors = getZodFieldErrors(validation.error);

      // The token has no input, so a token error must not fail silently.
      if (errors.resetToken) {
        toast.error("This reset link is invalid. Please request a new one.");
      }

      setFieldErrors(errors);
      return;
    }

    setLoading(true);

    try {
      const response: unknown = await resetPassword({
        resetToken: validation.data.resetToken,
        newPassword: validation.data.newPassword,
      });

      toast.success(
        getApiSuccessMessage(
          response,
          "Password reset successfully. Please sign in.",
        ),
      );

      // replace: true also removes the token from the URL / history
      navigate(ROUTES.login, { replace: true });
    } catch (requestError) {
      const parsed = parseApiError(requestError);

      if (Object.keys(parsed.fieldErrors).length > 0) {
        // Backend field validation → inline under the field
        const { resetToken: tokenError, ...rest } = parsed.fieldErrors;
        setFieldErrors(rest);

        if (tokenError) toast.error(tokenError);
      } else {
        // General API message → red toast (top-right)
        toast.error(parsed.message);
      }
    } finally {
      setLoading(false);
    }
  }

  // ------------------------------------------------
  // No token in the URL → nothing to reset
  // ------------------------------------------------

  if (!resetToken) {
    return (
      <AuthLayout>
        <AuthHeader
          icon={LinkIcon}
          eyebrow="Password recovery"
          title="Invalid reset link"
          subtitle="This link is missing its reset token or has expired. Request a new one to continue."
        />

        <Link
          to={ROUTES.forgotPassword}
          className="mt-6 flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700"
        >
          Request a new link
        </Link>

        <AuthFooter>
          <Link
            to={ROUTES.login}
            className="font-bold text-blue-600 hover:text-blue-700 hover:underline hover:underline-offset-4"
          >
            Back to sign in
          </Link>
        </AuthFooter>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthHeader
        icon={KeyRound}
        eyebrow="Password recovery"
        title="Create a new password"
        subtitle="Choose a strong password to secure your account."
      />

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={newPassword}
          onChange={(event) => {
            setNewPassword(event.target.value);
            setFieldErrors((current) => ({ ...current, newPassword: "" }));
          }}
          error={fieldErrors.newPassword}
          minLength={8}
          required
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value);
            setFieldErrors((current) => ({ ...current, confirmPassword: "" }));
          }}
          error={fieldErrors.confirmPassword}
          minLength={8}
          required
        />
        <Button
          type="submit"
          loading={loading}
          className="w-full shadow-lg shadow-blue-600/25"
        >
          Reset password
        </Button>
      </form>

      <AuthFooter>
        <Link
          to={ROUTES.login}
          className="font-bold text-blue-600 hover:text-blue-700 hover:underline hover:underline-offset-4"
        >
          Back to sign in
        </Link>
      </AuthFooter>
    </AuthLayout>
  );
}

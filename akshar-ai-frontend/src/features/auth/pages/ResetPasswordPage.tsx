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
  resetPasswordSchema,
} from "../validation/auth.validation";

interface ResetPasswordLocationState {
  resetToken?: string;
  email?: string;
}

export function ResetPasswordPage() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as ResetPasswordLocationState | null;
  const [resetToken, setResetToken] = useState(state?.resetToken ?? "");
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
      setFieldErrors(getZodFieldErrors(validation.error));
      return;
    }

    setLoading(true);

    try {
      await resetPassword({
        resetToken: validation.data.resetToken,
        newPassword: validation.data.newPassword,
      });

      navigate(ROUTES.login, {
        replace: true,
        state: {
          message: "Password reset successfully. Please sign in.",
        },
      });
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
        <p className="text-sm font-semibold text-blue-600">Password recovery</p>
        <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
          Create a new password
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Use your verified reset token to secure your account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <Input
          label="Reset token"
          type="text"
          value={resetToken}
          onChange={(event) => setResetToken(event.target.value)}
          error={fieldErrors.resetToken}
          required
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          error={fieldErrors.newPassword}
          minLength={8}
          required
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          error={fieldErrors.confirmPassword}
          minLength={8}
          required
        />
        <Button type="submit" loading={loading} className="w-full">
          Reset password
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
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

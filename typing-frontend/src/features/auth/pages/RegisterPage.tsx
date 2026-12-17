import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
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
import {
  emailSchema,
  getZodFieldErrors,
  registerSchema,
} from "../validation/auth.validation";
import { parseApiError } from "../../../utils/apiError";
import { toastAuthSuccess } from "../utils/authFeedback";

interface RegisterLocationState {
  email?: string;
  emailVerified?: boolean;
  from?: string;
}

const VERIFIED_EMAIL_KEY = "akshar_registration_email_verified";
const PENDING_EMAIL_KEY = "akshar_registration_email";
const REGISTRATION_NAME_KEY = "akshar_registration_name";

export function RegisterPage() {
  const { register, requestOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as RegisterLocationState | null;
  const storedVerifiedEmail = sessionStorage.getItem(VERIFIED_EMAIL_KEY);
  // Keep the page the user came from, so login returns there.
  const loginState = state?.from ? { from: state.from } : undefined;

  const [form, setForm] = useState({
    name: sessionStorage.getItem(REGISTRATION_NAME_KEY) ?? "",
    email: state?.email ?? storedVerifiedEmail ?? "",
    password: "",
  });
  const [emailVerified, setEmailVerified] = useState(
    Boolean(state?.emailVerified && state.email === storedVerifiedEmail),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    if (field === "name") sessionStorage.setItem(REGISTRATION_NAME_KEY, value);
    setFieldErrors((current) => ({ ...current, [field]: "" }));

    if (field === "email" && emailVerified) {
      setEmailVerified(false);
      sessionStorage.removeItem(VERIFIED_EMAIL_KEY);
    }
  }

  async function handleVerifyEmail() {
    setFieldErrors({});

    const validation = emailSchema.safeParse(form.email);

    // Frontend validation → inline only
    if (!validation.success) {
      setFieldErrors({
        email: validation.error.issues[0]?.message ?? "Invalid email address",
      });
      return;
    }

    const email = validation.data;
    setSendingOtp(true);

    try {
      const response: unknown = await requestOtp({
        email,
        purpose: "verify_email",
      });
      toastAuthSuccess(response);

      sessionStorage.setItem(PENDING_EMAIL_KEY, email);

      navigate(ROUTES.verifyOtp, {
        replace: true,
        state: {
          email,
          purpose: "verify_email",
          returnTo: ROUTES.register,
        },
      });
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
      setSendingOtp(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setLoading(true);

    // Frontend/business validation → inline only
    if (!emailVerified) {
      setFieldErrors({
        email: "Please verify your email address before creating your account.",
      });
      setLoading(false);
      return;
    }

    const validation = registerSchema.safeParse(form);

    // Frontend Zod validation → inline only
    if (!validation.success) {
      setFieldErrors(getZodFieldErrors(validation.error));
      setLoading(false);
      return;
    }

    try {
      const response: unknown = await register(validation.data);
      toastAuthSuccess(response);

      sessionStorage.removeItem(VERIFIED_EMAIL_KEY);
      sessionStorage.removeItem(PENDING_EMAIL_KEY);
      sessionStorage.removeItem(REGISTRATION_NAME_KEY);

      navigate(ROUTES.login, { replace: true, state: loginState });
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
        icon={UserPlus}
        eyebrow="Get started"
        title="Create your account"
        subtitle="Verify your email first, then create your Akshar AI account."
      />

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Input
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Your full name"
          value={form.name}
          onChange={(event) => update("name", event.target.value)}
          error={fieldErrors.name}
          required
        />

        <div>
          <label
            htmlFor="register-email"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Email address
          </label>
          <div className="flex gap-2">
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(event) => update("email", event.target.value)}
              disabled={emailVerified}
              required
              className={`min-w-0 flex-1 rounded-xl border bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 ${fieldErrors.email ? "border-red-300" : "border-slate-300"} ${emailVerified ? "bg-slate-50 text-slate-500" : ""}`}
            />

            {!emailVerified ? (
              <button
                type="button"
                onClick={handleVerifyEmail}
                disabled={sendingOtp || !form.email.trim()}
                className="shrink-0 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {sendingOtp ? "Sending..." : "Verify Email"}
              </button>
            ) : (
              <div className="flex shrink-0 items-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-bold text-emerald-700">
                ✓ Verified
              </div>
            )}
          </div>
          {fieldErrors.email && (
            <p className="mt-1 text-xs font-medium text-red-600">
              {fieldErrors.email}
            </p>
          )}
          <p className="mt-2 text-xs text-slate-400">
            You must verify your email before creating your account.
          </p>
        </div>

        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          value={form.password}
          onChange={(event) => update("password", event.target.value)}
          error={fieldErrors.password}
          minLength={8}
          required
        />

        <Button
          type="submit"
          loading={loading}
          disabled={!emailVerified}
          className="w-full shadow-lg shadow-indigo-600/25"
        >
          {emailVerified ? "Create account" : "Verify email to continue"}
        </Button>
      </form>

      <AuthFooter>
        Already have an account?{" "}
        <Link
          to={ROUTES.login}
          state={loginState}
          className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline hover:underline-offset-4"
        >
          Sign in
        </Link>
      </AuthFooter>
    </AuthLayout>
  );
}

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  KeyRound,
  LockKeyhole,
  Mail,
  MailCheck,
  UserPlus,
  type LucideIcon,
} from "lucide-react";

import { CommonModal } from "../../../components/ui/CommonModal";
import { Alert } from "../../../components/ui/Alert";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { useAuthRedirect } from "../../../components/routing/useAuthRedirect";
import { useAuth } from "../context/useAuth";
import {
  emailSchema,
  getZodFieldErrors,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} from "../validation/auth.validation";
import { handleFormError, notify } from "../../../utils/notify";
import type { OtpPurpose } from "../types/auth.types";

export type AuthModalView =
  | "login"
  | "register"
  | "verify_otp"
  | "forgot_password"
  | "reset_password";

export interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  initialView?: AuthModalView;
  initialEmail?: string;
  initialMessage?: string;
  resetToken?: string;
  /** Which OTP flow /verify-otp should open in (defaults to email verification). */
  initialPurpose?: OtpPurpose;
  onSuccess?: () => void;
}

const VERIFIED_EMAIL_KEY = "akshar_registration_email_verified";
const PENDING_EMAIL_KEY = "akshar_registration_email";
const REGISTRATION_NAME_KEY = "akshar_registration_name";

// Fields each form really has. Server errors for any other field go to a toast.
const LOGIN_FIELDS = ["email", "password"] as const;
const REGISTER_FIELDS = ["name", "email", "password"] as const;
const OTP_FIELDS = ["email", "otp"] as const;
const EMAIL_FIELDS = ["email"] as const;
const RESET_FIELDS = ["newPassword", "confirmPassword"] as const;

// The form is mounted only while the modal is open, so every open starts fresh.
export function AuthModal(props: AuthModalProps) {
  if (!props.open) return null;

  return <AuthModalContent {...props} />;
}

function AuthModalContent({
  open,
  onClose,
  initialView = "login",
  initialEmail = "",
  initialMessage = "",
  resetToken = "",
  initialPurpose = "verify_email",
  onSuccess,
}: AuthModalProps) {
  const { login, register, requestOtp, verifyOtp, resetPassword, status } =
    useAuth();

  const { afterLogin } = useAuthRedirect();

  const [view, setView] = useState<AuthModalView>(initialView);
  const [bannerMessage, setBannerMessage] = useState(initialMessage);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState(initialEmail);
  const [loginPassword, setLoginPassword] = useState("");
  const previousAuthStatus = useRef(status);

  // Register state
  const storedVerifiedEmail = sessionStorage.getItem(VERIFIED_EMAIL_KEY);

  const [regForm, setRegForm] = useState({
    name: sessionStorage.getItem(REGISTRATION_NAME_KEY) ?? "",
    email: initialEmail || storedVerifiedEmail || "",
    password: "",
  });

  const [emailVerified, setEmailVerified] = useState(
    Boolean(storedVerifiedEmail && regForm.email === storedVerifiedEmail),
  );

  // Verify OTP state
  const [otpPurpose, setOtpPurpose] = useState<OtpPurpose>(initialPurpose);

  const [otpEmail, setOtpEmail] = useState(
    initialEmail || sessionStorage.getItem(PENDING_EMAIL_KEY) || "",
  );

  const [otpCode, setOtpCode] = useState("");

  // Forgot & Reset Password state
  const [forgotEmail, setForgotEmail] = useState(initialEmail);
  const [activeResetToken, setActiveResetToken] = useState(resetToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (!open) return;

    setView(initialView);
    setBannerMessage(initialMessage);
    setFieldErrors({});

    if (initialEmail) {
      setLoginEmail(initialEmail);
      setForgotEmail(initialEmail);
      setOtpEmail(initialEmail);

      setRegForm((prev) => ({
        ...prev,
        email: initialEmail,
      }));
    }

    if (resetToken) {
      setActiveResetToken(resetToken);
    }
  }, [open, initialView, initialEmail, initialMessage, resetToken]);

  useEffect(() => {
    if (
      previousAuthStatus.current === "authenticated" &&
      status === "unauthenticated"
    ) {
      setLoginEmail("");
      setLoginPassword("");
      setFieldErrors({});
    }

    previousAuthStatus.current = status;
  }, [status]);

  function switchView(nextView: AuthModalView, clearBanner = true) {
    setView(nextView);
    setFieldErrors({});

    if (clearBanner) {
      setBannerMessage("");
    }
  }

  // Closing the modal also discards the saved registration draft.
  function clearRegistrationDraft() {
    sessionStorage.removeItem(VERIFIED_EMAIL_KEY);
    sessionStorage.removeItem(PENDING_EMAIL_KEY);
    sessionStorage.removeItem(REGISTRATION_NAME_KEY);
  }

  function handleClose() {
    clearRegistrationDraft();
    onClose();
  }

  // ------------------------------------------------
  // 1. Login
  // ------------------------------------------------

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});

    const validation = loginSchema.safeParse({
      email: loginEmail,
      password: loginPassword,
    });

    if (!validation.success) {
      setFieldErrors(getZodFieldErrors(validation.error));
      return;
    }

    setLoading(true);

    try {
      const response: unknown = await login(validation.data);

      notify.success(response, "Signed in successfully.");

      setLoginEmail("");
      setLoginPassword("");

      // A successful sign-in should make one navigation directly to the
      // requested page. Calling handleClose() first also triggers the route
      // wrapper's close navigation, which can race with this redirect.
      clearRegistrationDraft();

      if (onSuccess) {
        onSuccess();
      } else {
        afterLogin();
      }
    } catch (requestError) {
      handleFormError(requestError, {
        fields: LOGIN_FIELDS,
        setFieldErrors,
      });
    } finally {
      setLoading(false);
    }
  }

  // ------------------------------------------------
  // 2. Register: Send Email OTP
  // ------------------------------------------------

  async function handleSendRegisterOtp() {
    setFieldErrors({});

    const validation = emailSchema.safeParse(regForm.email);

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

      notify.success(response, "Verification code sent.");

      sessionStorage.setItem(PENDING_EMAIL_KEY, email);

      setOtpEmail(email);
      setOtpPurpose("verify_email");
      setOtpCode("");

      switchView("verify_otp");
    } catch (requestError) {
      handleFormError(requestError, {
        fields: EMAIL_FIELDS,
        setFieldErrors,
      });
    } finally {
      setSendingOtp(false);
    }
  }

  // ------------------------------------------------
  // 3. Register Submit
  // ------------------------------------------------

  async function handleRegisterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setLoading(true);

    if (!emailVerified) {
      setFieldErrors({
        email: "Please verify your email address before creating your account.",
      });

      setLoading(false);
      return;
    }

    const validation = registerSchema.safeParse(regForm);

    if (!validation.success) {
      setFieldErrors(getZodFieldErrors(validation.error));
      setLoading(false);
      return;
    }

    try {
      const response: unknown = await register(validation.data);

      const registerMessage = notify.success(
        response,
        "Registration successful. Please sign in.",
      );

      sessionStorage.removeItem(VERIFIED_EMAIL_KEY);
      sessionStorage.removeItem(PENDING_EMAIL_KEY);
      sessionStorage.removeItem(REGISTRATION_NAME_KEY);

      setLoginEmail(validation.data.email);
      setBannerMessage(registerMessage);

      switchView("login", false);
    } catch (requestError) {
      handleFormError(requestError, {
        fields: REGISTER_FIELDS,
        setFieldErrors,
      });
    } finally {
      setLoading(false);
    }
  }

  // ------------------------------------------------
  // 4. Verify OTP & Resend
  // ------------------------------------------------

  async function handleVerifyOtpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});

    const validation = verifyOtpSchema.safeParse({
      email: otpEmail,
      otp: otpCode,
      purpose: otpPurpose,
    });

    if (!validation.success) {
      setFieldErrors(getZodFieldErrors(validation.error));
      return;
    }

    setLoading(true);

    try {
      const result = await verifyOtp(validation.data);

      notify.success(result, "Verification successful.");

      if (otpPurpose === "verify_email") {
        sessionStorage.setItem(VERIFIED_EMAIL_KEY, validation.data.email);

        sessionStorage.setItem(PENDING_EMAIL_KEY, validation.data.email);

        setRegForm((prev) => ({
          ...prev,
          email: validation.data.email,
        }));

        setEmailVerified(true);
        switchView("register");

        return;
      }

      const receivedToken = result.data?.resetToken;

      if (!receivedToken) {
        notify.error("Password reset token was not received.");
        return;
      }

      setActiveResetToken(receivedToken);
      switchView("reset_password");
    } catch (requestError) {
      handleFormError(requestError, {
        fields: OTP_FIELDS,
        setFieldErrors,
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    const validation = verifyOtpSchema.shape.email.safeParse(otpEmail);

    if (!validation.success) {
      setFieldErrors({
        email: validation.error.issues[0]?.message ?? "Invalid email address",
      });
      return;
    }

    setSendingOtp(true);

    try {
      const response: unknown = await requestOtp({
        email: validation.data,
        purpose: otpPurpose,
      });

      notify.success(response, "Verification code sent.");

      setOtpCode("");
    } catch (requestError) {
      handleFormError(requestError, {
        fields: EMAIL_FIELDS,
        setFieldErrors,
      });
    } finally {
      setSendingOtp(false);
    }
  }

  // ------------------------------------------------
  // 5. Forgot Password
  // ------------------------------------------------

  async function handleForgotSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});

    const validation = emailSchema.safeParse(forgotEmail);

    if (!validation.success) {
      setFieldErrors({
        email: validation.error.issues[0]?.message ?? "Invalid email address",
      });
      return;
    }

    setLoading(true);

    try {
      const response: unknown = await requestOtp({
        email: validation.data,
        purpose: "password_reset",
      });

      notify.success(response, "Verification code sent.");

      setOtpEmail(validation.data);
      setOtpPurpose("password_reset");
      setOtpCode("");

      switchView("verify_otp");
    } catch (requestError) {
      handleFormError(requestError, {
        fields: EMAIL_FIELDS,
        setFieldErrors,
      });
    } finally {
      setLoading(false);
    }
  }

  // ------------------------------------------------
  // 6. Reset Password
  // ------------------------------------------------

  async function handleResetSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});

    const validation = resetPasswordSchema.safeParse({
      resetToken: activeResetToken,
      newPassword,
      confirmPassword,
    });

    if (!validation.success) {
      const errors = getZodFieldErrors(validation.error);

      if (errors.resetToken) {
        notify.error("This reset link is invalid. Please request a new one.");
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

      const resetMessage = notify.success(
        response,
        "Password reset successfully. Please sign in.",
      );

      setNewPassword("");
      setConfirmPassword("");

      setBannerMessage(resetMessage);

      switchView("login", false);
    } catch (requestError) {
      // A bad or expired reset token has no input, so it is shown as a notice.
      handleFormError(requestError, {
        fields: RESET_FIELDS,
        setFieldErrors,
      });
    } finally {
      setLoading(false);
    }
  }

  // ------------------------------------------------
  // Header Configuration
  // ------------------------------------------------

  const headerConfig: Record<
    AuthModalView,
    {
      icon: LucideIcon;
      eyebrow: string;
      title: string;
      subtitle: string;
    }
  > = {
    login: {
      icon: LockKeyhole,
      eyebrow: "Welcome back",
      title: "Sign in to your account",
      subtitle: "Continue your government exam typing preparation.",
    },
    register: {
      icon: UserPlus,
      eyebrow: "Get started",
      title: "Create your account",
      subtitle: "Verify your email first, then create your Akshar AI account.",
    },
    verify_otp: {
      icon: MailCheck,
      eyebrow:
        otpPurpose === "password_reset"
          ? "Password recovery"
          : "Email verification",
      title: "Verify your OTP",
      subtitle: "Enter the verification code sent to your email address.",
    },
    forgot_password: {
      icon: Mail,
      eyebrow: "Account recovery",
      title: "Reset your password",
      subtitle: "We'll send a verification code to your registered email.",
    },
    reset_password: {
      icon: KeyRound,
      eyebrow: "Password recovery",
      title: "Create a new password",
      subtitle: "Choose a strong password to secure your account.",
    },
  };

  const currentHeader = headerConfig[view];

  // ------------------------------------------------
  // Render
  // ------------------------------------------------

  return (
    <CommonModal
      open={open}
      onClose={handleClose}
      icon={currentHeader.icon}
      eyebrow={currentHeader.eyebrow}
      title={currentHeader.title}
      subtitle={currentHeader.subtitle}
      footer={
        view === "login" ? (
          <>
            Don't have an account?{" "}
            <button
              type="button"
              onClick={() => switchView("register")}
              className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline hover:underline-offset-4"
            >
              Create account
            </button>
          </>
        ) : view === "register" ? (
          <>
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => switchView("login")}
              className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline hover:underline-offset-4"
            >
              Sign in
            </button>
          </>
        ) : view === "verify_otp" ? (
          <button
            type="button"
            onClick={() =>
              switchView(
                otpPurpose === "verify_email" ? "register" : "forgot_password",
              )
            }
            className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline hover:underline-offset-4"
          >
            Go back
          </button>
        ) : (
          <>
            Remember your password?{" "}
            <button
              type="button"
              onClick={() => switchView("login")}
              className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline hover:underline-offset-4"
            >
              Back to sign in
            </button>
          </>
        )
      }
    >
      {/* VIEW 1: LOGIN */}
      {view === "login" && (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          {bannerMessage && <Alert message={bannerMessage} variant="success" />}

          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={loginEmail}
            onChange={(e) => {
              setLoginEmail(e.target.value);
              setFieldErrors((curr) => ({
                ...curr,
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
            value={loginPassword}
            onChange={(e) => {
              setLoginPassword(e.target.value);
              setFieldErrors((curr) => ({
                ...curr,
                password: "",
              }));
            }}
            error={fieldErrors.password}
            required
          />

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setForgotEmail(loginEmail);
                switchView("forgot_password");
              }}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline hover:underline-offset-4"
            >
              Forgot password?
            </button>
          </div>

          <Button
            type="submit"
            loading={loading}
            className="w-full shadow-lg shadow-indigo-600/25"
          >
            Sign in
          </Button>
        </form>
      )}

      {/* VIEW 2: REGISTER */}
      {view === "register" && (
        <form onSubmit={handleRegisterSubmit} className="space-y-4">
          <Input
            label="Full name"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            value={regForm.name}
            onChange={(e) => {
              setRegForm((curr) => ({
                ...curr,
                name: e.target.value,
              }));
              sessionStorage.setItem(REGISTRATION_NAME_KEY, e.target.value);

              setFieldErrors((curr) => ({
                ...curr,
                name: "",
              }));
            }}
            error={fieldErrors.name}
            required
          />

          <div>
            <label
              htmlFor="modal-register-email"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Email address
            </label>

            <div className="flex gap-2">
              <input
                id="modal-register-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={regForm.email}
                onChange={(e) => {
                  const val = e.target.value;

                  setRegForm((curr) => ({
                    ...curr,
                    email: val,
                  }));

                  setFieldErrors((curr) => ({
                    ...curr,
                    email: "",
                  }));

                  if (emailVerified) {
                    setEmailVerified(false);
                    sessionStorage.removeItem(VERIFIED_EMAIL_KEY);
                  }
                }}
                disabled={emailVerified}
                required
                className={`min-w-0 flex-1 rounded-xl border bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 ${
                  fieldErrors.email ? "border-red-300" : "border-slate-300"
                } ${emailVerified ? "bg-slate-50 text-slate-500" : ""}`}
              />

              {!emailVerified ? (
                <button
                  type="button"
                  onClick={handleSendRegisterOtp}
                  disabled={sendingOtp || !regForm.email.trim()}
                  className="shrink-0 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sendingOtp ? "Sending..." : "Verify Email"}
                </button>
              ) : (
                <div className="flex shrink-0 items-center gap-2">
                  <span className="flex h-full items-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-sm font-bold text-emerald-700">
                    ✓ Verified
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailVerified(false);
                      sessionStorage.removeItem(VERIFIED_EMAIL_KEY);
                    }}
                    className="rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    Change
                  </button>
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
            value={regForm.password}
            onChange={(e) => {
              setRegForm((curr) => ({
                ...curr,
                password: e.target.value,
              }));

              setFieldErrors((curr) => ({
                ...curr,
                password: "",
              }));
            }}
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
      )}

      {/* VIEW 3: VERIFY OTP */}
      {view === "verify_otp" && (
        <div className="space-y-4">
          <form onSubmit={handleVerifyOtpSubmit} className="space-y-4">
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              value={otpEmail}
              disabled
              error={fieldErrors.email}
              required
            />

            <Input
              label="Verification code"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Enter 6-digit OTP"
              value={otpCode}
              onChange={(e) => {
                setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));

                setFieldErrors((curr) => ({
                  ...curr,
                  otp: "",
                }));
              }}
              maxLength={6}
              error={fieldErrors.otp}
              required
            />

            <Button
              type="submit"
              loading={loading}
              disabled={otpCode.length !== 6}
              className="w-full shadow-lg shadow-indigo-600/25"
            >
              Verify code
            </Button>
          </form>

          <button
            type="button"
            onClick={handleResendOtp}
            disabled={sendingOtp}
            className="w-full text-center text-xs font-bold text-indigo-600 hover:text-indigo-700 hover:underline hover:underline-offset-4 disabled:opacity-50"
          >
            {sendingOtp ? "Sending..." : "Resend OTP"}
          </button>
        </div>
      )}

      {/* VIEW 4: FORGOT PASSWORD */}
      {view === "forgot_password" && (
        <form onSubmit={handleForgotSubmit} className="space-y-4">
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={forgotEmail}
            onChange={(e) => {
              setForgotEmail(e.target.value);
              setFieldErrors({});
            }}
            error={fieldErrors.email}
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
      )}

      {/* VIEW 5: RESET PASSWORD */}
      {view === "reset_password" && (
        <form onSubmit={handleResetSubmit} className="space-y-4">
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);

              setFieldErrors((curr) => ({
                ...curr,
                newPassword: "",
              }));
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
            onChange={(e) => {
              setConfirmPassword(e.target.value);

              setFieldErrors((curr) => ({
                ...curr,
                confirmPassword: "",
              }));
            }}
            error={fieldErrors.confirmPassword}
            minLength={8}
            required
          />

          <Button
            type="submit"
            loading={loading}
            className="w-full shadow-lg shadow-indigo-600/25"
          >
            Reset password
          </Button>
        </form>
      )}
    </CommonModal>
  );
}

import { z } from "zod";
import axios from "axios";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Invalid email address")
  .max(254, "Email address is too long");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must not exceed 128 characters");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128, "Password must not exceed 128 characters")
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name must not exceed 100 characters"),
  email: emailSchema,
  password: passwordSchema
});

export const requestOtpSchema = z.object({
  email: emailSchema,
  purpose: z.enum(["verify_email", "password_reset"])
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: z.string().trim().regex(/^\d{6}$/, "OTP must be exactly 6 digits"),
  purpose: z.enum(["verify_email", "password_reset"])
});

export const resetPasswordSchema = z
  .object({
    resetToken: z.string().trim().min(1, "Reset token is required"),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password").max(128, "Password must not exceed 128 characters")
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match"
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type RequestOtpFormValues = z.infer<typeof requestOtpSchema>;
export type VerifyOtpFormValues = z.infer<typeof verifyOtpSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export function getZodFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};

  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }

  return fieldErrors;
}

interface ApiFieldError {
  field?: unknown;
  message?: unknown;
}

interface ApiErrorBody {
  errors?: unknown;
}

export function getApiFieldErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return {};

  const errors = error.response?.data?.errors;
  if (!Array.isArray(errors)) return {};

  const result: Record<string, string> = {};

  for (const item of errors as ApiFieldError[]) {
    if (
      typeof item?.field === "string" &&
      item.field.trim() &&
      typeof item?.message === "string" &&
      item.message.trim() &&
      !result[item.field]
    ) {
      result[item.field] = item.message;
    }
  }

  return result;
}

import { z } from "zod";

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Reminder time must use HH:mm (24-hour) format.");

const timezoneSchema = z
  .string()
  .trim()
  .min(1, "Timezone is required.")
  .max(100, "Timezone cannot exceed 100 characters.")
  .refine((value) => {
    try {
      Intl.DateTimeFormat("en-US", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Please provide a valid IANA timezone.");

export const updateTypingPreferencesSchema = z
  .object({
    typingLanguage: z.enum(["ENGLISH", "HINDI", "MARATHI"]).optional(),
    keyboardLayout: z.string().trim().min(1).max(50).optional(),
    preferredFont: z.string().trim().min(1).max(50).optional(),
    targetWpm: z.number().int().min(1).max(200).optional(),
    preferredDurationSeconds: z.number().int().min(60).max(3600).optional(),
    examType: z.enum(["WORD", "CHARACTER", "HYBRID"]).optional(),
    practiceDifficulty: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one typing preference is required.",
  });

export const updateNotificationPreferencesSchema = z
  .object({
    emailNotifications: z.boolean().optional(),
    examNotifications: z.boolean().optional(),
    practiceReminders: z.boolean().optional(),
    reminderTime: timeSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one notification preference is required.",
  });

export const updateAppearancePreferencesSchema = z
  .object({
    theme: z.enum(["LIGHT", "DARK", "SYSTEM"]).optional(),
    appLanguage: z.enum(["en", "hi", "mr"]).optional(),
    timezone: timezoneSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one appearance preference is required.",
  });

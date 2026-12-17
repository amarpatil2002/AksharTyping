import { z } from "zod";

// Reusable optional nullable text
const optionalNullableText = (max, label) =>
  z
    .string()
    .trim()
    .max(max, `${label} cannot exceed ${max} characters.`)
    .nullable()
    .optional();

// Date of birth validation
const dateOfBirthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must use YYYY-MM-DD format.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);

    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "Please provide a valid date.")
  .refine(
    (value) => value <= new Date().toISOString().slice(0, 10),
    "Date of birth cannot be in the future.",
  )
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

// Category group: User model
const categoryGroupSchema = z.enum(["OPEN", "RESERVED"]);

// Gender: UserProfile model
const genderSchema = z.enum(["male", "female", "other", "prefer_not_to_say"]);

// 1. Update account information
// PATCH /profile/account
// Email is intentionally excluded and cannot be changed.
export const updateUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must contain at least 2 characters.")
      .max(80, "Name cannot exceed 80 characters.")
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one account field is required.",
  });

// 2. Update personal information
// PATCH /profile/personal
// Stored in UserProfile model.
export const updatePersonalProfileSchema = z
  .object({
    dateOfBirth: z.union([dateOfBirthSchema, z.null()]).optional(),

    gender: z.union([genderSchema, z.null()]).optional(),

    mobileNumber: z
      .string()
      .trim()
      .min(7, "Mobile number is too short.")
      .max(20, "Mobile number cannot exceed 20 characters.")
      .regex(/^\+?[0-9()\-\s]+$/, "Please provide a valid mobile number.")
      .nullable()
      .optional(),

    state: optionalNullableText(100, "State"),

    district: optionalNullableText(100, "District"),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one personal information field is required.",
  });

// 3. Update candidate information
// PATCH /profile/candidate
// categoryGroup is stored in User.
// Other fields are stored in UserProfile.
export const updateCandidateProfileSchema = z
  .object({
    categoryGroup: categoryGroupSchema.optional(),

    educationQualification: optionalNullableText(
      100,
      "Education qualification",
    ),

    preferredExamIds: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Preferred exam cannot be empty.")
          .max(100, "Preferred exam cannot exceed 100 characters."),
      )
      .max(30, "You can enter at most 30 preferred exams.")
      .refine(
        (items) => new Set(items).size === items.length,
        "Duplicate preferred exams are not allowed.",
      )
      .optional(),

    preferredPost: optionalNullableText(100, "Preferred post"),

    preparationStatus: optionalNullableText(100, "Preparation status"),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one candidate profile field is required.",
  });

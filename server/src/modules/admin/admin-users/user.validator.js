import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID.");

const nameSchema = z
  .string()
  .trim()
  .min(2, "Name must contain at least 2 characters.")
  .max(80, "Name cannot exceed 80 characters.");

const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address.")
  .max(254, "Email cannot exceed 254 characters.")
  .transform((value) => value.toLowerCase());

const avatarUrlSchema = z
  .string()
  .trim()
  .url("Enter a valid avatar URL.")
  .nullable();

const roleSchema = z.enum(["user", "admin"]);
const statusSchema = z.enum(["active", "suspended", "pending"]);
const categoryGroupSchema = z.enum(["OPEN", "RESERVED"]);

export const createUserSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    emailVerified: z.boolean().optional(),
    avatarUrl: avatarUrlSchema.optional(),
    role: roleSchema.optional(),
    status: statusSchema.optional(),
    categoryGroup: categoryGroupSchema.optional(),
  })
  .strict();

export const updateUserSchema = z
  .object({
    name: nameSchema.optional(),
    email: emailSchema.optional(),
    emailVerified: z.boolean().optional(),
    avatarUrl: avatarUrlSchema.optional(),
    role: roleSchema.optional(),
    status: statusSchema.optional(),
    categoryGroup: categoryGroupSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required for update.",
  });

export const userIdParamsSchema = z
  .object({
    userId: objectIdSchema,
  })
  .strict();

const booleanQuerySchema = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

export const getUsersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(100).optional(),
    role: roleSchema.optional(),
    status: statusSchema.optional(),
    categoryGroup: categoryGroupSchema.optional(),
    emailVerified: booleanQuerySchema.optional(),
  })
  .strict();

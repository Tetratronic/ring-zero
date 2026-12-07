import * as z from "zod";
import type { GlobalRole } from "@/lib/admin-users-api";

export const ADMIN_SEARCH_QUERY_MAX = 200;

const emailField = z
  .string()
  .trim()
  .pipe(
    z
      .email("Enter a valid email address.")
      .max(320, "Email must contain at most 320 characters."),
  );

const usernameField = z
  .string()
  .trim()
  .pipe(
    z
      .string()
      .min(3, "Username must contain at least 3 characters.")
      .max(32, "Username must contain at most 32 characters.")
      .regex(/^[a-zA-Z0-9_-]+$/, "Use letters, numbers, underscores, or hyphens."),
  );

const passwordField = z
  .string()
  .min(12, "Password must contain at least 12 characters.")
  .max(128, "Password must contain at most 128 characters.")
  .refine(
    (password) => new TextEncoder().encode(password).byteLength <= 72,
    "Password must be at most 72 bytes in UTF-8.",
  );

export const adminRoleSchema = z.enum(
  ["USER", "MODERATOR", "ADMIN"] satisfies [GlobalRole, ...GlobalRole[]],
);

export const createAdminUserSchema = z.object({
  email: emailField,
  username: usernameField,
  password: passwordField,
  role: adminRoleSchema,
});

export const editAdminUserSchema = z.object({
  email: emailField.optional(),
  username: usernameField,
  password: passwordField.optional(),
  role: adminRoleSchema,
});

export function parseAdminRole(value: string): GlobalRole {
  const result = adminRoleSchema.safeParse(value);
  return result.success ? result.data : "USER";
}

export const adminSearchQuerySchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z.string().max(ADMIN_SEARCH_QUERY_MAX, `Search text must be at most ${ADMIN_SEARCH_QUERY_MAX} characters.`),
  );

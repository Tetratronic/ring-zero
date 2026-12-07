import * as z from "zod";
import { newPasswordField } from "./auth-form-schema";

export const RESET_TOKEN_REGEX = /^[a-f0-9]{64}$/;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address.").max(320)),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().regex(RESET_TOKEN_REGEX, "Invalid password reset link."),
    password: newPasswordField,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordFormSchema = forgotPasswordSchema.extend({
  token: z.string(),
  password: z.string(),
  confirmPassword: z.string(),
});

export const resetPasswordFormSchema = resetPasswordSchema.safeExtend({
  email: z.string(),
});

export type RecoveryValues = z.infer<typeof forgotPasswordFormSchema>;

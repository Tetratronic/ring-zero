"use client";

import { toast } from "sonner";
import Link from "next/link";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { AuthShell } from "@/components/auth-shell";
import { API_URL } from "@/lib/api";
import { extractApiMessage } from "@/lib/api-client";
import {
  forgotPasswordFormSchema,
  RESET_TOKEN_REGEX,
  resetPasswordFormSchema,
  type RecoveryValues,
} from "@/lib/password-recovery-schema";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const RESOLVERS = {
  "forgot-password": zodResolver(forgotPasswordFormSchema),
  "reset-password": zodResolver(resetPasswordFormSchema),
} as const;

export function PasswordRecoveryForm({
  mode,
  token = "",
}: {
  mode: "forgot-password" | "reset-password";
  token?: string;
}) {
  const isReset = mode === "reset-password";
  const invalidLink = isReset && !RESET_TOKEN_REGEX.test(token);
  const [success, setSuccess] = useState<string | null>(null);
  const form = useForm<RecoveryValues>({
    resolver: RESOLVERS[mode],
    defaultValues: { email: "", token, password: "", confirmPassword: "" },
  });
  const { isSubmitting, errors } = form.formState;

  async function onSubmit(values: RecoveryValues) {
    form.clearErrors("root");
    try {
      const response = await fetch(`${API_URL}/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify(
          isReset ? { token: values.token, password: values.password } : { email: values.email },
        ),
      });
      const body: unknown = await response.json().catch(() => null);
      const message = extractApiMessage(
        body,
        response.ok
          ? "Request completed."
          : "Could not complete your request. Try again.",
      );
      if (!response.ok) {
        toast.error(message);
        form.setError("root.server", { message });
        return;
      }
      toast.success(message);
      setSuccess(message);
      form.reset();
    } catch {
      const message = "The authentication service is unavailable. Try again.";
      toast.error(message);
      form.setError("root.server", { message });
    }
  }

  return (
    <AuthShell
      title={isReset ? "Choose a new password" : "Forgot your password?"}
      description={
        isReset
          ? "Set a new password for your account."
          : "Enter your email address and we'll send a password reset link."
      }
      footer={
        <>
          {!invalidLink && !success ? (
            <Button type="submit" form={mode} className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Please wait…" : isReset ? "Reset password" : "Send reset link"}
            </Button>
          ) : null}
          {isReset && !success ? (
            <Link href="/forgot-password" className="text-sm underline underline-offset-4">
              Request a new reset link
            </Link>
          ) : null}
          <Link href="/login" className="text-sm underline underline-offset-4">
            Back to sign in
          </Link>
        </>
      }
    >
      {invalidLink ? (
        <p role="alert">This password reset link is invalid. Request a new link.</p>
      ) : success ? (
        <p role="status">{success}</p>
      ) : (
        <form id={mode} noValidate onSubmit={form.handleSubmit(onSubmit)} aria-busy={isSubmitting}>
          <FieldGroup>
            {!isReset ? (
              <Controller
                name="email"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="recovery-email">Email address</FieldLabel>
                    <Input
                      {...field}
                      id="recovery-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      disabled={isSubmitting}
                      aria-invalid={fieldState.invalid}
                      aria-describedby={fieldState.invalid ? "recovery-email-error" : undefined}
                    />
                    {fieldState.invalid ? (
                      <FieldError id="recovery-email-error" errors={[fieldState.error]} />
                    ) : null}
                  </Field>
                )}
              />
            ) : (
              <>
                <Controller
                  name="password"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="recovery-password">New password</FieldLabel>
                      <Input
                        {...field}
                        id="recovery-password"
                        type="password"
                        autoComplete="new-password"
                        disabled={isSubmitting}
                        aria-invalid={fieldState.invalid}
                        aria-describedby={`recovery-password-help${fieldState.invalid ? " recovery-password-error" : ""}`}
                      />
                      <FieldDescription id="recovery-password-help">
                        Use at least 12 characters and at most 72 bytes in UTF-8.
                      </FieldDescription>
                      {fieldState.invalid ? (
                        <FieldError id="recovery-password-error" errors={[fieldState.error]} />
                      ) : null}
                    </Field>
                  )}
                />
                <Controller
                  name="confirmPassword"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="recovery-confirm">Confirm new password</FieldLabel>
                      <Input
                        {...field}
                        id="recovery-confirm"
                        type="password"
                        autoComplete="new-password"
                        disabled={isSubmitting}
                        aria-invalid={fieldState.invalid}
                        aria-describedby={fieldState.invalid ? "recovery-confirm-error" : undefined}
                      />
                      {fieldState.invalid ? (
                        <FieldError id="recovery-confirm-error" errors={[fieldState.error]} />
                      ) : null}
                    </Field>
                  )}
                />
              </>
            )}
            {errors.root?.server?.message ? (
              <p role="alert" className="text-sm text-destructive">
                {errors.root.server.message}
              </p>
            ) : null}
          </FieldGroup>
        </form>
      )}
    </AuthShell>
  );
}

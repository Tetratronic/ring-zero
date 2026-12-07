"use client";

import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { EyeIcon, EyeOffIcon } from "lucide-react";
  
import { AuthShell } from "@/components/auth-shell";
import { ResendVerificationForm } from "@/components/resend-verification-form";
import { TwoFactorChallengeForm } from "@/components/two-factor-challenge-form";
import { API_URL } from "@/lib/api";
import { extractApiMessage, markRefreshed } from "@/lib/api-client";
import {
  createAuthSchema,
  type AuthMode,
  type AuthValues,
} from "@/lib/auth-form-schema";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const RESOLVERS = {
  login: zodResolver(createAuthSchema("login")),
  register: zodResolver(createAuthSchema("register")),
} as const;

export function AuthForm({
  mode,
  verificationStatus,
  initialTwoFactor = false,
  backgroundSrc = "/images/login.jpg",
}: {
  mode: AuthMode;
  verificationStatus?: "verified" | "invalid";
  initialTwoFactor?: boolean;
  backgroundSrc?: string;
}) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [resendEmail, setResendEmail] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [twoFactorRequired, setTwoFactorRequired] = useState(
    !isRegister && initialTwoFactor,
  );
  const form = useForm<AuthValues>({
    resolver: RESOLVERS[mode],
    defaultValues: {
      email: "",
      username: "",
      password: "",
      confirmPassword: "",
    },
  });
  const { isSubmitting, errors } = form.formState;
  const formId = `auth-${mode}`;

  async function onSubmit(data: AuthValues) {
    form.clearErrors("root");
    setSuccessMessage(null);
    setResendEmail(null);
    const payload = isRegister
      ? {
          email: data.email,
          username: data.username,
          password: data.password,
          confirmPassword: data.confirmPassword,
        }
      : { email: data.email, password: data.password };

    try {
      const response = await fetch(`${API_URL}/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify(payload),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = extractApiMessage(
          body,
          "Authentication failed. Check your details and try again.",
        );
        if (
          !isRegister &&
          typeof body === "object" &&
          body !== null &&
          "code" in body &&
          body.code === "EMAIL_NOT_VERIFIED"
        ) {
          setResendEmail(data.email.trim().toLowerCase());
        }
        toast.error(message);
        form.setError("root.server", { message });
        return;
      }
      if (isRegister) {
        const message = extractApiMessage(
          body,
          "Account created. Check your email to verify your account.",
        );
        toast.success(message);
        setSuccessMessage(message);
        setResendEmail(data.email.trim().toLowerCase());
        return;
      }
      if (
        typeof body === "object" &&
        body !== null &&
        "requiresTwoFactor" in body &&
        body.requiresTwoFactor === true
      ) {
        window.history.replaceState(null, "", "/login?twoFactor=1");
        setTwoFactorRequired(true);
        return;
      }
      markRefreshed();
      toast.success("Signed in.");
      router.replace("/dashboard");
      router.refresh();
    } catch {
      const message = "The authentication service is unavailable. Try again.";
      toast.error(message);
      form.setError("root.server", { message });
    }
  }

  if (twoFactorRequired) {
    return (
      <AuthShell
        title="Two-factor authentication"
        description="Enter the 6-digit code from your authenticator app or use one of your saved recovery codes."
        backgroundSrc={backgroundSrc}
      >
        <TwoFactorChallengeForm
          onBack={() => {
            window.history.replaceState(null, "", "/login");
            setTwoFactorRequired(false);
          }}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={isRegister ? "Create your account" : "Welcome back"}
      description={
        isRegister
          ? "Choose a username and join the community."
          : "Sign in to continue to your community."
      }
      backgroundSrc={backgroundSrc}
      footerClassName="flex-col gap-4 border-primary/50 bg-card/15"
      footer={
        <>
          <Button
            type="submit"
            form={formId}
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting
              ? "Please wait…"
              : isRegister
                ? "Create account"
                : "Sign in"}
          </Button>
          {successMessage ? (
            <p role="status" className="text-sm text-emerald-500">
              {successMessage}
            </p>
          ) : null}
          {resendEmail ? (
            <ResendVerificationForm
              key={resendEmail}
              email={resendEmail}
              initialCooldown={isRegister ? 60 : 0}
            />
          ) : null}
          {!isRegister && !resendEmail ? (
            <Link href="/resend-verification" className="text-sm underline underline-offset-4">
              Need a verification email?
            </Link>
          ) : null}
          <a
            href={`${API_URL}/auth/github`}
            className={buttonVariants({
              variant: "outline",
              className: "w-full",
            })}
          >
            Continue with GitHub
          </a>
          <p className="text-center text-sm text-muted-foreground">
            {isRegister ? "Already have an account? " : "New to Ring Zero? "}
            <Link
              className="font-medium text-foreground underline underline-offset-4"
              href={isRegister ? "/login" : "/register"}
            >
              {isRegister ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </>
      }
    >
      {verificationStatus === "verified" ? (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          Email verified. You can sign in.
        </p>
      ) : null}
      {verificationStatus === "invalid" ? (
        <p role="alert" className="mb-4 text-sm text-destructive">
          This verification link is invalid or has expired.{" "}
          <Link href="/resend-verification" className="underline underline-offset-4">
            Request a new verification email
          </Link>
          .
        </p>
      ) : null}
      <form
        id={formId}
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        aria-busy={isSubmitting}
      >
        <FieldGroup>
          {isRegister ? (
            <Controller
              name="username"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${formId}-username`} className="text-base">
                    Username
                  </FieldLabel>
                  <Input
                    {...field}
                    id={`${formId}-username`}
                    autoComplete="username"
                    placeholder="packet_smith"
                    disabled={isSubmitting}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={`${formId}-username-help${fieldState.invalid ? ` ${formId}-username-error` : ""}`}
                  />
                  <FieldDescription id={`${formId}-username-help`}>
                    3 to 32 letters, numbers, underscores, or hyphens.
                  </FieldDescription>
                  {fieldState.invalid ? (
                    <FieldError
                      id={`${formId}-username-error`}
                      errors={[fieldState.error]}
                    />
                  ) : null}
                </Field>
              )}
            />
          ) : null}
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={`${formId}-email`} className="text-base">
                  Email address
                </FieldLabel>
                <Input
                  {...field}
                  id={`${formId}-email`}
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  disabled={isSubmitting}
                  aria-invalid={fieldState.invalid}
                  aria-describedby={fieldState.invalid ? `${formId}-email-error` : undefined}
                />
                {fieldState.invalid ? (
                  <FieldError
                    id={`${formId}-email-error`}
                    errors={[fieldState.error]}
                  />
                ) : null}
              </Field>
            )}
          />
          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={`${formId}-password`} className="text-base">
                  Password
                </FieldLabel>
                <div className="relative">
                  <Input
                    {...field}
                    id={`${formId}-password`}
                    type={showPassword ? "text" : "password"}
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    className="pr-11"
                    disabled={isSubmitting}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={fieldState.invalid ? `${formId}-password-error` : undefined}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full"
                    disabled={isSubmitting}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-controls={`${formId}-password`}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    {showPassword ? (
                      <EyeOffIcon aria-hidden="true" />
                    ) : (
                      <EyeIcon aria-hidden="true" />
                    )}
                  </Button>
                </div>
                {fieldState.invalid ? (
                  <FieldError
                    id={`${formId}-password-error`}
                    errors={[fieldState.error]}
                  />
                ) : null}
              </Field>
            )}
          />
          {isRegister ? (
            <Controller
              name="confirmPassword"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${formId}-confirm-password`} className="text-base">
                    Confirm password
                  </FieldLabel>
                  <Input
                    {...field}
                    id={`${formId}-confirm-password`}
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    disabled={isSubmitting}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid ? `${formId}-confirm-password-error` : undefined
                    }
                  />
                  {fieldState.invalid ? (
                    <FieldError
                      id={`${formId}-confirm-password-error`}
                      errors={[fieldState.error]}
                    />
                  ) : null}
                </Field>
              )}
            />
          ) : null}
          {errors.root?.server?.message ? (
            <p role="alert" className="text-sm text-destructive">
              {errors.root.server.message}
            </p>
          ) : null}
          {!isRegister ? (
            <Link href="/forgot-password" className="text-sm underline underline-offset-4">
              Forgot password?
            </Link>
          ) : null}
        </FieldGroup>
      </form>
    </AuthShell>
  );
}

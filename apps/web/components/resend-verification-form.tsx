"use client";

import { toast } from "sonner";
import { useEffect, useState, type FormEvent } from "react";
import { API_URL } from "@/lib/api";
import { extractApiMessage } from "@/lib/api-client";
import { emailField } from "@/lib/auth-form-schema";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function ResendVerificationForm({
  email,
  initialCooldown = 0,
}: {
  email?: string;
  initialCooldown?: number;
}) {
  const [pending, setPending] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(
      () => setCooldown((seconds) => Math.max(0, seconds - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || cooldown > 0) return;
    const address =
      email ?? String(new FormData(event.currentTarget).get("email") ?? "");
    const parsed = emailField.safeParse(address);
    if (!parsed.success) {
      setMessage(null);
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }

    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`${API_URL}/auth/resend-verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ email: parsed.data.toLowerCase() }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (response.status === 429) {
        setCooldown(60);
        throw new Error(
          extractApiMessage(body, "Too many requests. Wait 1 minute and try again."),
        );
      }
      if (!response.ok) {
        throw new Error(
          extractApiMessage(body, "Could not send a verification link. Try again."),
        );
      }
      setCooldown(60);
      toast.success("Verification email requested.");
      setMessage(
        "If this email belongs to an unverified account, we will send a verification link. Check your inbox and spam folder. Only the latest link works.",
      );
    } catch (err) {
      const message = err instanceof Error && !(err instanceof TypeError)
        ? err.message
        : "The authentication service is unavailable. Try again.";
      toast.error(message);
      setError(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending} className="w-full">
      <FieldGroup>
        {email ? (
          <p className="text-sm text-muted-foreground">
            Verification email for {email}
          </p>
        ) : (
          <Field>
            <FieldLabel htmlFor="verification-email">Email address</FieldLabel>
            <Input
              id="verification-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              maxLength={320}
              disabled={pending}
            />
          </Field>
        )}
        <Button
          type="submit"
          variant="outline"
          disabled={pending || cooldown > 0}
          className="w-full"
        >
          {pending
            ? "Sending…"
            : cooldown > 0
              ? `Resend in ${cooldown} seconds`
              : "Resend verification email"}
        </Button>
        {message ? (
          <p role="status" className="text-sm text-muted-foreground">
            {message}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </FieldGroup>
    </form>
  );
}

import { AuthForm } from "@/components/auth-form";
import { GuestOnly } from "@/components/guest-only";
import { hasSessionCookie, redirectIfAuthenticated } from "@/lib/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    verified?: string;
    verification?: string;
    twoFactor?: string;
  }>;
}) {
  await redirectIfAuthenticated();
  const [hasSessionHint, params] = await Promise.all([
    hasSessionCookie(),
    searchParams,
  ]);
  const verificationStatus =
    params.verified === "1"
      ? "verified"
      : params.verification === "invalid"
        ? "invalid"
        : undefined;

  const content = (
    <AuthForm
      mode="login"
      verificationStatus={verificationStatus}
      initialTwoFactor={params.twoFactor === "1"}
      backgroundSrc="/images/login.jpg"
    />
  );

  return hasSessionHint ? <GuestOnly>{content}</GuestOnly> : content;
}

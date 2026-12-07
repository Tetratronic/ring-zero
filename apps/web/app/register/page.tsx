import { AuthForm } from "@/components/auth-form";
import { GuestOnly } from "@/components/guest-only";
import { hasSessionCookie, redirectIfAuthenticated } from "@/lib/auth";

export default async function RegisterPage() {
  await redirectIfAuthenticated();
  const hasSessionHint = await hasSessionCookie();
  const content = <AuthForm mode="register" />;
  return hasSessionHint ? <GuestOnly>{content}</GuestOnly> : content;
}

import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ResendVerificationForm } from "@/components/resend-verification-form";

export default function ResendVerificationPage() {
  return (
    <AuthShell
      title="Verify your email"
      description="Did not get the verification email, or did the link expire? Request a new verification email."
      backgroundSrc={null}
      footer={
        <Link href="/login" className="text-sm underline underline-offset-4">
          Back to sign in
        </Link>
      }
    >
      <ResendVerificationForm />
    </AuthShell>
  );
}

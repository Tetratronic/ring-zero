import Link from "next/link";

export function LegalLinks() {
  const linkStyle = "inline-flex min-h-6 items-center rounded-sm underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

  return (
    <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
      <Link href="/privacy" className={linkStyle}>Privacy Policy</Link>
      <Link href="/terms" className={linkStyle}>Terms of Service</Link>
    </nav>
  );
}

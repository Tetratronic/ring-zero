import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";
import { LegalLinks } from "@/components/legal-links";

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dark min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <header className="border-b border-border py-5">
          <BrandMark />
        </header>
        <main className="space-y-8 py-10 sm:py-14 [&_h1]:text-4xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h2]:text-xl [&_h2]:font-semibold [&_p]:mt-2 [&_p]:leading-7 [&_p]:text-muted-foreground [&_a]:rounded-sm [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4">
          {children}
        </main>
        <footer className="border-t border-border py-6">
          <LegalLinks />
        </footer>
      </div>
    </div>
  );
}

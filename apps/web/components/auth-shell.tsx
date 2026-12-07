import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { LegalLinks } from "@/components/legal-links";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function AuthShell({
  title,
  description,
  children,
  footer,
  footerClassName = "flex-col gap-4",
  backgroundSrc = "/images/login.jpg",
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  footerClassName?: string;
  backgroundSrc?: string | null;
}) {
  return (
    <main className="dark relative flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-4 py-10 text-foreground">
      {backgroundSrc ? (
        <Image
          src={backgroundSrc}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-50"
        />
      ) : null}
      <Link href="/" className="relative font-mono text-base font-semibold">
        Ring Zero
      </Link>
      <Card className="relative w-full max-w-md border-primary/10 bg-card/85 md:bg-card/45 md:backdrop-blur-xl">
        <CardHeader>
          <CardTitle>
            <h1>{title}</h1>
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
        {footer ? <CardFooter className={footerClassName}>{footer}</CardFooter> : null}
      </Card>
      <div className="relative">
        <LegalLinks />
      </div>
    </main>
  );
}

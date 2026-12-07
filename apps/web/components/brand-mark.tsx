import Link from "next/link";
import Image from "next/image";

export function BrandLogo() {
  return <Image src="/ring-zero.png" alt="" width={32} height={32} unoptimized className="shrink-0" />;
}

export function BrandMark() {
  return (
    <Link
      href="/"
      aria-label="Ring Zero home"
      className="group inline-flex shrink-0 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <BrandLogo />
      <span className="flex flex-col">
        <span className="text-lg leading-tight font-bold tracking-tight">
          Ring Zero<span className="text-primary">.</span>
        </span>
        <span className="mt-1 text-xs font-medium tracking-wide text-muted-foreground">
          Security community
        </span>
      </span>
    </Link>
  );
}

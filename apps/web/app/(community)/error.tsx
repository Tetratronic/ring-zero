"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default function CommunityError({ reset }: { reset: () => void }) {
  return (
    <main className="flex min-h-[calc(100dvh-4rem)] min-w-0 flex-1 items-center justify-center p-4">
      <Empty className="max-w-md border border-dashed border-border/70 bg-card/30">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AlertCircle aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>Something went wrong</EmptyTitle>
          <EmptyDescription>
            This page failed to load. Try again or return to your dashboard.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row flex-wrap justify-center gap-2">
          <Button variant="outline" size="sm" onClick={reset}>
            Try again
          </Button>
          <Link href="/dashboard" className={buttonVariants({ size: "sm" })}>
            Go to dashboard
          </Link>
        </EmptyContent>
      </Empty>
    </main>
  );
}

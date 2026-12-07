"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export default function ChatError({ reset }: { reset: () => void; }) {
  return (
    <main className="flex min-h-[calc(100dvh-4rem)] min-w-0 flex-1 items-center justify-center p-4">
      <Empty className="max-w-md border border-dashed border-border/70 bg-card/30">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AlertCircle aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>Chat couldn’t load</EmptyTitle>
          <EmptyDescription>
            Something went wrong while opening chat. Try again.
          </EmptyDescription>
        </EmptyHeader>
        <Button variant="outline" onClick={reset}>
          Try again
        </Button>
      </Empty>
    </main>
  );
}

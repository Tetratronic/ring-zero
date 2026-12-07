"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { checkSession } from "@/lib/api-client";

export function GuestOnly({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    let active = true;

    checkSession()
      .then((authenticated) => {
        if (!active) return;
        if (authenticated) {
          router.replace("/dashboard");
          router.refresh();
        } else {
          setIsGuest(true);
        }
      })
      .catch(() => {
        if (active) setIsGuest(true);
      });

    return () => {
      active = false;
    };
  }, [router]);

  if (!isGuest) {
    return (
      <main className="dark grid min-h-dvh place-items-center bg-background text-muted-foreground">
        <p role="status" className="text-sm">Checking your session…</p>
      </main>
    );
  }

  return children;
}

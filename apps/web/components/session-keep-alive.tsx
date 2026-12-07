"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { keepSessionAlive } from "@/lib/api-client";

const TICK_MS = 60_000;

export function SessionKeepAlive() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      keepSessionAlive()
        .then((authenticated) => {
          // The refresh token was rejected, so let the server layout send the user to login.
          if (active && !authenticated) router.refresh();
        })
        .catch(() => {
          // Network hiccup; the next tick retries.
        });
    };

    tick();
    const interval = window.setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [router]);

  return null;
}

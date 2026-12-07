"use client";

import { useRealtime } from "@/components/realtime-provider";

export type { SessionUser as CurrentUser } from "@/lib/auth";

export function useCurrentUser() {
  const { user } = useRealtime();
  return { user };
}

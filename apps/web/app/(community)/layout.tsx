import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { RealtimeProvider } from "@/components/realtime-provider";
import { SessionKeepAlive } from "@/components/session-keep-alive";
import { requireAuthenticated } from "@/lib/auth";

export default async function CommunityLayout({ children }: { children: ReactNode }) {
  const user = await requireAuthenticated();
  return (
    <RealtimeProvider initialUser={user}>
      <SessionKeepAlive />
      <AppShell>{children}</AppShell>
    </RealtimeProvider>
  );
}

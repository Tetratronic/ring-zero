"use client";

import { useEffect, useState } from "react";
import { UserRoundX } from "lucide-react";
import { useApiResource } from "@/hooks/use-api-resource";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { unblockUser } from "../friends-api";
import type { BlockedUser } from "../types";
import { RequestUser } from "./FriendRequests";

function BlockedUsersLoading() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading blocked users…</span>
      {[0, 1].map((item) => (
        <div key={item} className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-24" /></div>
        </div>
      ))}
    </div>
  );
}

export function BlockedUsers({ refreshKey = 0 }: { refreshKey?: number }) {
  const blockedUsers = useApiResource<BlockedUser[]>("/friends/blocked");
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (refreshKey > 0) blockedUsers.reload();
  }, [blockedUsers.reload, refreshKey]);

  async function handleUnblock(userId: string) {
    setUnblockingId(userId);
    setActionError(null);
    try {
      await unblockUser(userId);
      blockedUsers.reload();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to unblock this user.");
    } finally {
      setUnblockingId(null);
    }
  }

  if (blockedUsers.loading) return <BlockedUsersLoading />;

  if (blockedUsers.error) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert variant="destructive"><AlertDescription>{blockedUsers.error}</AlertDescription></Alert>
        <Button variant="outline" onClick={blockedUsers.reload}>Try again</Button>
      </div>
    );
  }

  if (!blockedUsers.data?.length) {
    return (
      <Empty className="min-h-64 border border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><UserRoundX aria-hidden="true" /></EmptyMedia>
          <EmptyTitle>No blocked users</EmptyTitle>
          <EmptyDescription>People you block will appear here. You can unblock them at any time.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <section aria-label="Blocked users">
      {actionError && <Alert variant="destructive" className="mb-4"><AlertDescription>{actionError}</AlertDescription></Alert>}
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium">{blockedUsers.data.length} blocked {blockedUsers.data.length === 1 ? "user" : "users"}</h2>
        <Button variant="outline" size="sm" disabled={blockedUsers.loading} onClick={blockedUsers.reload}>Refresh</Button>
      </div>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {blockedUsers.data.map(({ blockId, user }) => {
          return (
            <li key={blockId} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <RequestUser user={user} />
              <Button
                size="sm"
                variant="outline"
                disabled={unblockingId !== null}
                onClick={() => void handleUnblock(user.id)}
                className="sm:shrink-0"
              >
                Unblock
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
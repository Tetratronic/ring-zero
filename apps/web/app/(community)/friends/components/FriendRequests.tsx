"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useApiResource } from "@/hooks/use-api-resource";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { getAvatarUrl, getShortInitials } from "@/lib/display-helpers";
import { acceptFriendRequest, rejectFriendRequest } from "../friends-api";
import type { FriendUser, IncomingFriendRequest, OutgoingFriendRequest } from "../types";

function displayName(user: FriendUser) {
  // display name of a user, join first and last name if available, else fallback to username
  return [user.profile?.name, user.profile?.lastName].filter(Boolean).join(" ") || user.username;
}

export function RequestUser({
  user,
  interactive = true,
  isOnline,
}: {
  user: FriendUser;
  interactive?: boolean;
  isOnline?: boolean;
}) {
  const name = displayName(user);
  const avatarSrc = getAvatarUrl(user.profile?.imageUrl);
  const profileHref = `/profile/${encodeURIComponent(user.profile?.id ?? user.username)}`;

  const content = (
    <>
      {/* if the friend has image, display it. else, display AvatarFallback initials */}
      <Avatar size="lg">
        {avatarSrc && <AvatarImage src={avatarSrc} alt="" />}
        <AvatarFallback>{getShortInitials(name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium group-hover:underline">{name}</p>
          {typeof isOnline === "boolean" && (
            <span
              className={`flex shrink-0 items-center gap-1.5 text-xs ${
                isOnline ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
              }`}
            >
              <span
                aria-hidden="true"
                className={`size-2 rounded-full ${
                  isOnline ? "bg-emerald-500" : "bg-muted-foreground/50"
                }`}
              />
              {isOnline ? "Online" : "Offline"}
            </span>
          )}
        </div>
        <p className="truncate text-sm text-muted-foreground">@{user.username}</p>
      </div>
    </>
  );

  if (interactive && profileHref) {
    return (
      <Link
        href={profileHref}
        className="group flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {content}
      </Link>
    );
  }

  return <div className="flex min-w-0 items-center gap-3">{content}</div>;
}

function RequestsLoading() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading friend requests…</span>
      {[0, 1].map((item) => (
        <div key={item} className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-24" /></div>
        </div>
      ))}
    </div>
  );
}

function IncomingRequests({
  requests,
  busy,
  onAccept,
  onReject,
}: {
  requests: IncomingFriendRequest[];
  busy: boolean;
  onAccept: (requestId: string) => void;
  onReject: (requestId: string) => void;
}) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-medium">Incoming requests</h2>
      {requests.length ? (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {requests.map((request) => (
            <li key={request.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <RequestUser user={request.requester} />
              <div className="flex gap-2 sm:shrink-0">
                {/* busy: if the action is currently in progress, disable the buttons (double click protection) */}
                <Button size="sm" disabled={busy} onClick={() => onAccept(request.id)}>Accept</Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => onReject(request.id)}>Reject</Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">No incoming requests.</p>
      )}
    </section>
  );
}

function OutgoingRequests({
  requests,
  busy,
  onCancel,
}: {
  requests: OutgoingFriendRequest[];
  busy: boolean;
  onCancel: (requestId: string) => void;
}) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-medium">Outgoing requests</h2>
      {requests.length ? (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {requests.map((request) => (
            <li key={request.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <RequestUser user={request.addressee} />
              <Button size="sm" variant="outline" disabled={busy} onClick={() => onCancel(request.id)} className="sm:shrink-0">Cancel request</Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">No outgoing requests.</p>
      )}
    </section>
  );
}

export function FriendRequests({
  onFriendAccepted,
  refreshKey = 0,
}: {
  onFriendAccepted: () => void;
  refreshKey?: number;
}) {
  const incoming = useApiResource<IncomingFriendRequest[]>("/friends/requests/pending");
  const outgoing = useApiResource<OutgoingFriendRequest[]>("/friends/requests/outgoing");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const reloadIncoming = incoming.reload;
  const reloadOutgoing = outgoing.reload;

  useEffect(() => {
    if (refreshKey > 0) {
      reloadIncoming();
      reloadOutgoing();
    }
  }, [refreshKey, reloadIncoming, reloadOutgoing]);

  async function runAction(action: () => Promise<unknown>, accepted = false) {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      incoming.reload();
      outgoing.reload();
      if (accepted) onFriendAccepted();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to update the friend request.");
    } finally {
      setBusy(false);
    }
  }

  if (incoming.loading || outgoing.loading) {
    return <RequestsLoading />;
  }

  if (incoming.error || outgoing.error) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert variant="destructive">
          <AlertDescription>{incoming.error ?? outgoing.error}</AlertDescription>
        </Alert>
        {incoming.error && <Button variant="outline" onClick={incoming.reload}>Retry incoming requests</Button>}
        {outgoing.error && <Button variant="outline" onClick={outgoing.reload}>Retry outgoing requests</Button>}
      </div>
    );
  }

  const incomingRequests = incoming.data ?? [];
  const outgoingRequests = outgoing.data ?? [];

  if (!incomingRequests.length && !outgoingRequests.length) {
    return (
      <Empty className="min-h-64 border border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><span aria-hidden="true" className="text-base">↔</span></EmptyMedia>
          <EmptyTitle>No friend requests</EmptyTitle>
          <EmptyDescription>Incoming and outgoing friend requests will show up here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {actionError && <Alert variant="destructive"><AlertDescription>{actionError}</AlertDescription></Alert>}
      <IncomingRequests
        requests={incomingRequests}
        busy={busy}
        onAccept={(id) => void runAction(() => acceptFriendRequest(id), true)}
        onReject={(id) => void runAction(() => rejectFriendRequest(id))}
      />
      <OutgoingRequests
        requests={outgoingRequests}
        busy={busy}
        onCancel={(id) => void runAction(() => rejectFriendRequest(id, "cancel"))}
      />
    </div>
  );
}

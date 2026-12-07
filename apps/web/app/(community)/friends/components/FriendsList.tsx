"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { ConfirmAction } from "@/components/moderation/confirm-action";
import { useRealtime } from "@/components/realtime-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { createDirectConversation } from "@/lib/chat-api";
import { withMutationToast } from "@/lib/mutation-notifications";
import type { Friendship } from "../types";
import { RequestUser } from "./FriendRequests";
import { blockUser, getFriends, removeFriend } from "../friends-api";

type PendingConfirmation =
  | { type: "remove"; friendshipId: string; username: string }
  | { type: "block"; friendshipId: string; userId: string; username: string };

function FriendsLoading() {
  return (
    <div className="flex flex-col gap-4">
      {[0, 1, 2].map((item) => (
        <div key={item} className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FriendsList({
  refreshKey = 0,
  onUserRemoved,
  onUserBlocked,
}: {
  refreshKey?: number;
  onUserRemoved?: () => void;
  onUserBlocked?: () => void;
}) {
  const router = useRouter();
  const { socket } = useRealtime();
  const [friends, setFriends] = useState<Friendship[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [actingFriendshipId, setActingFriendshipId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<PendingConfirmation | null>(null);
  // Sequence numbers keep socket presence updates that arrive during an in-flight fetch.
  const eventSeqRef = useRef(0);
  const presenceRef = useRef<Record<string, { isOnline: boolean; seq: number }>>({});

  const reload = useCallback((showLoading = false) => {
    if (showLoading) {
      setLoading(true);
      setError(null);
    }
    setReloadNonce((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const fetchStartedAt = eventSeqRef.current;

    getFriends(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const pendingPresence = presenceRef.current;
        for (const [id, entry] of Object.entries(pendingPresence)) {
          if (entry.seq <= fetchStartedAt) delete pendingPresence[id];
        }
        setFriends(
          data.map((item) => {
            const pending = pendingPresence[item.friend.id];
            return pending
              ? { ...item, friend: { ...item.friend, isOnline: pending.isOnline } }
              : item;
          }),
        );
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "We couldn't load this right now.");
        setLoading(false);
      });

    return () => controller.abort();
  }, [refreshKey, reloadNonce]);

  useEffect(() => {
    if (!socket) return;

    const handleConnect = () => reload();
    const handlePresence = ({ userId, isOnline }: { userId: string; isOnline: boolean }) => {
      const seq = ++eventSeqRef.current;
      presenceRef.current[userId] = { isOnline, seq };
      setFriends((current) =>
        current?.map((item) =>
          item.friend.id === userId
            ? { ...item, friend: { ...item.friend, isOnline } }
            : item,
        ) ?? current,
      );
    };

    socket.on("connect", handleConnect);
    socket.on("friends.presence.changed", handlePresence);
    return () => {
      socket.off("connect", handleConnect);
      socket.off("friends.presence.changed", handlePresence);
    };
  }, [socket, reload]);

  async function handleMessage(friendshipId: string, userId: string, username: string) {
    setActingFriendshipId(friendshipId);
    setActionError(null);
    try {
      const { id } = await withMutationToast(
        createDirectConversation(userId),
        `Conversation with @${username} opened.`,
      );
      router.push(`/chat?conversation=${encodeURIComponent(id)}`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to open conversation.");
    } finally {
      setActingFriendshipId(null);
    }
  }

  async function handleRemove(friendshipId: string) {
    setActingFriendshipId(friendshipId);
    setActionError(null);
    try {
      await removeFriend(friendshipId);
      reload();
      onUserRemoved?.();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to remove this friend.");
      throw error;
    } finally {
      setActingFriendshipId(null);
    }
  }

  async function handleBlock(friendshipId: string, userId: string) {
    setActingFriendshipId(friendshipId);
    setActionError(null);
    try {
      await blockUser(userId);
      reload();
      onUserBlocked?.();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to block this friend.");
      throw error;
    } finally {
      setActingFriendshipId(null);
    }
  }

  if (loading)
    return <FriendsLoading />;

  if (error) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => reload(true)}>Try again</Button>
      </div>
    );
  }

  if (!friends || friends.length === 0) {
    return (
      <Empty className="min-h-64 border border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><Users aria-hidden="true" /></EmptyMedia>
          <EmptyTitle>No friends yet</EmptyTitle>
          <EmptyDescription>Find people in the community and send a friend request to get started.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <section>
      {actionError && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      )}
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium">{friends.length} {friends.length === 1 ? "friend" : "friends"}</h2>
        <Button variant="outline" size="sm" disabled={loading} onClick={() => reload(true)}>Refresh</Button>
      </div>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {friends.map(({ friendshipId, friend }) => {
          return (
            <li key={friendshipId} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <RequestUser user={friend} isOnline={friend.isOnline} />
              <div className="flex flex-wrap gap-2 sm:shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={actingFriendshipId !== null}
                  onClick={() => void handleMessage(friendshipId, friend.id, friend.username)}
                >
                  Message
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={actingFriendshipId !== null}
                  onClick={() =>
                    setConfirming({ type: "remove", friendshipId, username: friend.username })
                  }
                >
                  Remove friend
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={actingFriendshipId !== null}
                  onClick={() =>
                    setConfirming({
                      type: "block",
                      friendshipId,
                      userId: friend.id,
                      username: friend.username,
                    })
                  }
                >
                  Block
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {confirming && (
        <ConfirmAction
          title={
            confirming.type === "remove"
              ? `Remove @${confirming.username}?`
              : `Block @${confirming.username}?`
          }
          description={
            confirming.type === "remove"
              ? "They will be removed from your friends list and you won’t be able to message each other until you reconnect."
              : "This removes them from your friends list and prevents future friend requests or messages."
          }
          label={confirming.type === "remove" ? "Remove friend" : "Block user"}
          onConfirm={() =>
            confirming.type === "remove"
              ? handleRemove(confirming.friendshipId)
              : handleBlock(confirming.friendshipId, confirming.userId)
          }
          onClose={() => setConfirming(null)}
        />
      )}
    </section>
  );
}

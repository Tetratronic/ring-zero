"use client";

import { useEffect, useState } from "react";
import { UserRoundCheck, UserRoundPlus } from "lucide-react";

import {
  acceptFriendRequest,
  blockUser,
  getBlockedUsers,
  getFriends,
  rejectFriendRequest,
  removeFriend,
  sendFriendRequest,
} from "@/app/(community)/friends/friends-api";
import type {
  IncomingFriendRequest,
  OutgoingFriendRequest,
} from "@/app/(community)/friends/types";
import { ConfirmAction } from "@/components/moderation/confirm-action";
import { useRealtime } from "@/components/realtime-provider";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/hooks/use-current-user";
import { apiFetch } from "@/lib/api-client";

const FRIEND_REQUEST_ENDPOINTS = {
  outgoing: "/friends/requests/outgoing",
  pending: "/friends/requests/pending",
} as const;

type FriendRelation =
  | { status: "loading" }
  | { status: "none" }
  | { status: "friends"; friendshipId: string }
  | { status: "outgoing"; requestId: string }
  | { status: "incoming"; requestId: string }
  | { status: "blocked" };

/** Extracts an array from a Promise.allSettled entry, or [] if it failed. */
function settledArray<T>(result: PromiseSettledResult<T[]>): T[] {
  return result.status === "fulfilled" && Array.isArray(result.value) ? result.value : [];
}

async function fetchJsonArray<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const res = await apiFetch(path, { signal });
  return res.ok ? ((await res.json()) as T[]) : [];
}

async function resolveFriendRelation(
  targetUserId: string,
  signal: AbortSignal,
): Promise<FriendRelation> {
  const [friendsRes, blockedRes, outgoingRes, incomingRes] = await Promise.allSettled([
    getFriends(signal),
    getBlockedUsers(signal),
    fetchJsonArray<OutgoingFriendRequest>(FRIEND_REQUEST_ENDPOINTS.outgoing, signal),
    fetchJsonArray<IncomingFriendRequest>(FRIEND_REQUEST_ENDPOINTS.pending, signal),
  ]);

  const friendship = settledArray(friendsRes).find((f) => f.friend?.id === targetUserId);
  if (friendship) {
    return { status: "friends", friendshipId: friendship.friendshipId };
  }
  if (settledArray(blockedRes).some((b) => b.user?.id === targetUserId)) {
    return { status: "blocked" };
  }
  const outgoingRequest = settledArray(outgoingRes).find((r) => r.addresseeId === targetUserId);
  if (outgoingRequest) {
    return { status: "outgoing", requestId: outgoingRequest.id };
  }

  const incomingRequest = settledArray(incomingRes).find((r) => r.requesterId === targetUserId);
  if (incomingRequest) {
    return { status: "incoming", requestId: incomingRequest.id };
  }

  return { status: "none" };
}

export default function InviteFeat({ targetUserId }: { targetUserId: string | null }) {
  const { user: currentUser } = useCurrentUser();
  const { socket } = useRealtime();
  const [relationState, setRelationState] = useState<{
    key: string;
    relation: FriendRelation;
  } | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);
  const [confirming, setConfirming] = useState<"remove" | "block" | null>(null);

  const isOwnProfile = Boolean(currentUser && targetUserId && currentUser.id === targetUserId);
  const relationKey =
    currentUser && targetUserId && !isOwnProfile ? `${currentUser.id}:${targetUserId}` : null;

  useEffect(() => {
    if (!relationKey || !targetUserId) return;
    const controller = new AbortController();

    resolveFriendRelation(targetUserId, controller.signal).then((relation) => {
      if (!controller.signal.aborted) {
        setRelationState({ key: relationKey, relation });
      }
    });

    return () => controller.abort();
  }, [relationKey, targetUserId, refreshNonce]);

  useEffect(() => {
    if (!socket || !relationKey) return;
    const handleChange = (href?: string) => {
      if (href?.startsWith("/friends")) setRefreshNonce((n) => n + 1);
    };
    socket.on("notifications.changed", handleChange);
    return () => {
      socket.off("notifications.changed", handleChange);
    };
  }, [socket, relationKey]);

  const relation: FriendRelation =
    relationKey && relationState?.key === relationKey
      ? relationState.relation
      : { status: "loading" };

  const errorMessage =
    relationKey && errorState?.key === relationKey ? errorState.message : null;

  async function runAction(
    action: () => Promise<FriendRelation>,
    fallbackError: string,
    rethrow = false,
  ) {
    if (!relationKey || busy) return;
    setBusy(true);
    setErrorState(null);
    try {
      const nextRelation = await action();
      setRelationState({ key: relationKey, relation: nextRelation });
    } catch (error) {
      setErrorState({
        key: relationKey,
        message: error instanceof Error ? error.message : fallbackError,
      });
      if (rethrow) throw error;
    } finally {
      setBusy(false);
    }
  }

  if (!relationKey || relation.status === "loading" || relation.status === "blocked") {
    return null;
  }

  return (
    <div className="flex flex-col items-center gap-1.5 sm:shrink-0 sm:items-end">
      <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
        {relation.status === "friends" && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => setConfirming("remove")}
          >
            <UserRoundCheck data-icon="inline-start" />
            Remove friend
          </Button>
        )}

        {relation.status === "none" && targetUserId && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              void runAction(
                async () => {
                  const created = await sendFriendRequest(targetUserId);
                  return { status: "outgoing", requestId: created.id };
                },
                "Unable to send friend request.",
              )
            }
          >
            <UserRoundPlus data-icon="inline-start" />
            {busy ? "Sending…" : "Invite friend"}
          </Button>
        )}

        {relation.status === "outgoing" && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              void runAction(
                async () => {
                  await rejectFriendRequest(relation.requestId, "cancel");
                  return { status: "none" };
                },
                "Unable to cancel friend request.",
              )
            }
          >
            Cancel request
          </Button>
        )}

        {relation.status === "incoming" && (
          <>
            <Button
              size="sm"
              disabled={busy}
              onClick={() =>
                void runAction(
                  async () => {
                    await acceptFriendRequest(relation.requestId);
                    return { status: "friends", friendshipId: relation.requestId };
                  },
                  "Unable to accept friend request.",
                )
              }
            >
              <UserRoundCheck data-icon="inline-start" />
              {busy ? "Accepting…" : "Accept request"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void runAction(
                  async () => {
                    await rejectFriendRequest(relation.requestId);
                    return { status: "none" };
                  },
                  "Unable to decline friend request.",
                )
              }
            >
              Decline
            </Button>
          </>
        )}

        {targetUserId && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => setConfirming("block")}
          >
            Block
          </Button>
        )}
      </div>

      {errorMessage && <p className="text-xs text-destructive">{errorMessage}</p>}

      {confirming === "remove" && relation.status === "friends" && (
        <ConfirmAction
          title="Remove friend?"
          description="They will be removed from your friends list and you won’t be able to message each other until you reconnect."
          label="Remove friend"
          onConfirm={() =>
            runAction(
              async () => {
                await removeFriend(relation.friendshipId);
                return { status: "none" };
              },
              "Unable to remove friend.",
              true,
            )
          }
          onClose={() => setConfirming(null)}
        />
      )}

      {confirming === "block" && targetUserId && (
        <ConfirmAction
          title="Block this user?"
          description="Blocking removes any friendship or pending request and prevents future requests or messages."
          label="Block user"
          onConfirm={() =>
            runAction(
              async () => {
                await blockUser(targetUserId);
                return { status: "blocked" };
              },
              "Unable to block user.",
              true,
            )
          }
          onClose={() => setConfirming(null)}
        />
      )}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, MessagesSquare } from "lucide-react";
import { getFriends } from "@/app/(community)/friends/friends-api";
import type { Friendship } from "@/app/(community)/friends/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { getAvatarUrl } from "@/lib/display-helpers";
import { friendDisplayName, getErrorMessage, initials } from "./chat-utils";

type FriendsState = "loading" | "error" | "ready";

export function NewChatSheet({
  open,
  onOpenChange,
  onStartConversation,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStartConversation: (friendship: Friendship) => Promise<void>;
}) {
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [friendsState, setFriendsState] = useState<FriendsState>("loading");
  const [friendsError, setFriendsError] = useState<string | null>(null);
  const [friendSearch, setFriendSearch] = useState("");
  const [creatingFriendId, setCreatingFriendId] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();

    void getFriends(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setFriends(result.filter((friendship) => friendship.status === "ACCEPTED"));
        setFriendsError(null);
        setFriendsState("ready");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setFriendsError(getErrorMessage(error));
        setFriendsState("error");
      });

    return () => {
      controller.abort();
    };
  }, [open, retryNonce]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setCreateError(null);
      setFriendSearch("");
    }
    onOpenChange(nextOpen);
  }

  const filteredFriends = useMemo(() => {
    const query = friendSearch.trim().toLocaleLowerCase();
    if (!query) return friends;
    return friends.filter((friendship) =>
      `${friendship.friend.username} ${friendship.friend.profile?.name ?? ""} ${friendship.friend.profile?.lastName ?? ""}`
        .toLocaleLowerCase()
        .includes(query),
    );
  }, [friends, friendSearch]);

  async function startConversation(friendship: Friendship) {
    setCreatingFriendId(friendship.friend.id);
    setCreateError(null);
    try {
      await onStartConversation(friendship);
      handleOpenChange(false);
    } catch (error) {
      setCreateError(getErrorMessage(error));
    } finally {
      setCreatingFriendId(null);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="dark app-theme w-96! max-w-[calc(100vw-1rem)] gap-0 p-0">
        <SheetHeader className="border-b border-border/60">
          <SheetTitle>Start a conversation</SheetTitle>
          <SheetDescription>Choose a friend to open a direct chat.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <Input
            type="search"
            aria-label="Search friends"
            placeholder="Search friends"
            className="mb-4"
            value={friendSearch}
            onChange={(event) => setFriendSearch(event.currentTarget.value)}
          />
          {createError && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{createError}</AlertDescription>
            </Alert>
          )}
          {friendsState === "loading" && (
            <div role="status" aria-label="Loading friends" className="space-y-4">
              {[0, 1, 2].map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <Skeleton className="size-10 rounded-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ))}
            </div>
          )}
          {friendsState === "error" && (
            <div className="flex flex-col items-start gap-3">
              <Alert variant="destructive">
                <AlertDescription>{friendsError}</AlertDescription>
              </Alert>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setFriendsState("loading");
                  setFriendsError(null);
                  setRetryNonce((value) => value + 1);
                }}
              >
                Try again
              </Button>
            </div>
          )}
          {friendsState === "ready" && filteredFriends.length === 0 && (
            <Empty className="min-h-48 border-0">
              <EmptyHeader>
                <EmptyMedia variant="icon"><MessagesSquare aria-hidden="true" /></EmptyMedia>
                <EmptyTitle>{friends.length ? "No friends match" : "No friends yet"}</EmptyTitle>
                <EmptyDescription>
                  {friends.length
                    ? "Try another name."
                    : "Add friends before starting a conversation."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {friendsState === "ready" && filteredFriends.length > 0 && (
            <ul className="space-y-1">
              {filteredFriends.map((friendship) => {
                const name = friendDisplayName(friendship.friend);
                const avatarUrl = getAvatarUrl(friendship.friend.profile?.imageUrl);
                const creating = creatingFriendId === friendship.friend.id;
                return (
                  <li key={friendship.friendshipId}>
                    <button
                      type="button"
                      disabled={creatingFriendId !== null}
                      onClick={() => void startConversation(friendship)}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                    >
                      <Avatar className="size-10">
                        {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                        <AvatarFallback>{initials(name)}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          @{friendship.friend.username}
                        </span>
                      </span>
                      {creating && (
                        <LoaderCircle className="size-4 animate-spin" aria-label="Opening conversation" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

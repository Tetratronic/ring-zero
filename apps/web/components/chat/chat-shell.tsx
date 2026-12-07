"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MessageCircle } from "lucide-react";
import type { Friendship } from "@/app/(community)/friends/types";
import { useRealtime } from "@/components/realtime-provider";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import {
  createDirectConversation,
  listChatConversations,
  type ChatConversation,
  type ChatMessage,
} from "@/lib/chat-api";
import { withMutationToast } from "@/lib/mutation-notifications";
import { getErrorMessage } from "./chat-utils";
import { ConversationList } from "./conversation-list";
import { ConversationThread } from "./conversation-thread";
import { NewChatSheet } from "./new-chat-sheet";

export function ChatShell() {
  const { socket, user } = useRealtime();
  const initialConversationId = useSearchParams().get("conversation");
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    initialConversationId,
  );
  const [newChatOpen, setNewChatOpen] = useState(false);

  const refreshAbortRef = useRef<AbortController | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeConversationIdRef = useRef<string | null>(activeConversationId);
  const conversationIdsRef = useRef<Set<string>>(new Set());
  // Sequence numbers keep socket presence updates that arrive during an in-flight inbox fetch.
  const eventSeqRef = useRef(0);
  const presenceRef = useRef<Record<string, { isOnline: boolean; seq: number }>>({});

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    conversationIdsRef.current = new Set(conversations.map((c) => c.conversationId));
  }, [conversations]);

  const [prevConversationParam, setPrevConversationParam] = useState(initialConversationId);
  if (initialConversationId !== prevConversationParam) {
    setPrevConversationParam(initialConversationId);
    if (initialConversationId) setActiveConversationId(initialConversationId);
  }

  const refreshConversations = useCallback(async (): Promise<boolean> => {
    refreshAbortRef.current?.abort();
    const controller = new AbortController();
    refreshAbortRef.current = controller;
    const fetchStartedAt = eventSeqRef.current;

    try {
      const page = await listChatConversations(controller.signal);
      if (controller.signal.aborted) return false;

      const pendingPresence = presenceRef.current;
      for (const [id, entry] of Object.entries(pendingPresence)) {
        if (entry.seq <= fetchStartedAt) delete pendingPresence[id];
      }

      setConversations(
        page.conversations.map((conversation) => {
          const pending =
            conversation.canSendMessage && conversation.participant
              ? pendingPresence[conversation.participant.id]
              : undefined;
          return pending && conversation.participant
            ? {
                ...conversation,
                participant: { ...conversation.participant, isOnline: pending.isOnline },
              }
            : conversation;
        }),
      );
      setError(null);
      setLoading(false);
      return true;
    } catch (err) {
      if (controller.signal.aborted) return false;
      setError(getErrorMessage(err));
      setLoading(false);
      return false;
    }
  }, []);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      void refreshConversations();
    }, 150);
  }, [refreshConversations]);

  useEffect(() => {
    void refreshConversations();
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshAbortRef.current?.abort();
    };
  }, [refreshConversations]);

  // Refresh inbox on chat notifications/reconnect and keep online dots up to date.
  useEffect(() => {
    if (!socket) return;

    let connectedOnce = false;
    const handleConnect = () => {
      if (connectedOnce) scheduleRefresh();
      connectedOnce = true;
    };

    const handleInboxChange = (href?: string) => {
      if (href === "/chat") scheduleRefresh();
    };

    const handlePresence = ({
      userId,
      isOnline,
    }: {
      userId: string;
      isOnline: boolean;
    }) => {
      const seq = ++eventSeqRef.current;
      presenceRef.current[userId] = { isOnline, seq };
      setConversations((prev) =>
        prev.map((conversation) =>
          conversation.canSendMessage && conversation.participant?.id === userId
            ? { ...conversation, participant: { ...conversation.participant, isOnline } }
            : conversation,
        ),
      );
    };

    if (socket.connected) connectedOnce = true;
    socket.on("connect", handleConnect);
    socket.on("notifications.changed", handleInboxChange);
    socket.on("friends.presence.changed", handlePresence);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("notifications.changed", handleInboxChange);
      socket.off("friends.presence.changed", handlePresence);
    };
  }, [socket, scheduleRefresh]);

  const handleMessageActivity = useCallback(
    (message: ChatMessage) => {
      if (!conversationIdsRef.current.has(message.conversationId)) {
        scheduleRefresh();
        return;
      }
      setConversations((prev) => {
        const index = prev.findIndex((c) => c.conversationId === message.conversationId);
        if (index === -1) return prev;

        const target = prev[index];
        const isCurrent = activeConversationIdRef.current === message.conversationId;
        const updated: ChatConversation = {
          ...target,
          lastMessageAt: message.createdAt,
          updatedAt: message.createdAt,
          unreadCount: isCurrent ? 0 : target.unreadCount,
          lastMessage: {
            id: message.id,
            content: message.content,
            type: message.type,
            createdAt: message.createdAt,
            senderId: message.senderId,
            sender: { id: message.sender.id, username: message.sender.username },
          },
        };
        return [updated, ...prev.slice(0, index), ...prev.slice(index + 1)];
      });
    },
    [scheduleRefresh],
  );

  const handleMarkedRead = useCallback((conversationId: string) => {
    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.conversationId === conversationId && conversation.unreadCount > 0
          ? { ...conversation, unreadCount: 0 }
          : conversation,
      ),
    );
  }, []);

  async function startConversation(friendship: Friendship) {
    const created = await withMutationToast(
      createDirectConversation(friendship.friend.id),
      `Conversation with @${friendship.friend.username} opened.`,
    );
    const refreshed = await refreshConversations();
    if (!refreshed) {
      throw new Error("Conversation opened, but your inbox couldn’t refresh. Please try again.");
    }
    setActiveConversationId(created.id);
  }

  function retryConversations() {
    setLoading(true);
    setError(null);
    void refreshConversations();
  }

  const activeConversation =
    conversations.find((c) => c.conversationId === activeConversationId) ?? null;
  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

  return (
    <>
      <main className="flex h-[calc(100dvh-4rem)] min-h-0 min-w-0 flex-none overflow-hidden">
        <section
          aria-label="Conversations"
          className={`min-h-0 w-full min-w-0 flex-col border-r border-border/60 md:flex md:w-80 md:shrink-0 ${
            activeConversationId ? "hidden" : "flex"
          }`}
        >
          <header className="flex min-h-16 items-center justify-between gap-3 border-b border-border/60 px-4 sm:px-5">
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold tracking-tight">Messages</h2>
              <p className="text-xs text-muted-foreground">
                {totalUnread > 0 ? `${totalUnread} unread` : "Direct conversations"}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setNewChatOpen(true)}>
              New chat
            </Button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ConversationList
              conversations={conversations}
              loading={loading}
              error={error}
              selectedId={activeConversationId}
              onSelect={(conversation) => setActiveConversationId(conversation.conversationId)}
              onRetry={retryConversations}
            />
          </div>
        </section>

        {activeConversationId ? (
          <ConversationThread
            key={activeConversationId}
            conversationId={activeConversationId}
            participant={activeConversation?.participant ?? null}
            canSendMessage={activeConversation?.canSendMessage ?? false}
            disabledReason={activeConversation?.disabledReason ?? null}
            currentUserId={user?.id ?? null}
            onBack={() => setActiveConversationId(null)}
            onMessageActivity={handleMessageActivity}
            onMarkedRead={handleMarkedRead}
            onRefreshInbox={scheduleRefresh}
          />
        ) : (
          <section
            aria-label="Selected conversation"
            className="hidden min-h-0 min-w-0 flex-1 flex-col md:flex"
          >
            <Empty className="m-4 w-auto flex-1 border border-dashed border-border/70 bg-card/30">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageCircle aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>Select a conversation</EmptyTitle>
                <EmptyDescription>
                  Choose a direct conversation from your inbox to see messages here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </section>
        )}
      </main>

      <NewChatSheet
        open={newChatOpen}
        onOpenChange={setNewChatOpen}
        onStartConversation={startConversation}
      />
    </>
  );
}

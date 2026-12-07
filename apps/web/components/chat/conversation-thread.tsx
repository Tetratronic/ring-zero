"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, LoaderCircle, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { useRealtime } from "@/components/realtime-provider";
import {
  getChatMessages,
  markChatConversationRead,
  type ChatConversation,
  type ChatDisabledReason,
  type ChatMessage,
} from "@/lib/chat-api";
import { getAvatarUrl } from "@/lib/display-helpers";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Message, MessageAvatar, MessageContent, MessageHeader } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatDate,
  formatMessageTime,
  getDisabledMessage,
  getDisabledStatusLabel,
  getErrorMessage,
  initials,
  userName,
} from "./chat-utils";
import { MessageComposer } from "./message-composer";

const NEAR_BOTTOM_PX = 120;

export function ConversationThread({
  conversationId,
  participant,
  canSendMessage,
  disabledReason,
  currentUserId,
  onBack,
  onMessageActivity,
  onMarkedRead,
  onRefreshInbox,
}: {
  conversationId: string;
  participant: ChatConversation["participant"];
  canSendMessage: boolean;
  disabledReason: ChatDisabledReason | null;
  currentUserId: string | null;
  onBack: () => void;
  onMessageActivity: (message: ChatMessage) => void;
  onMarkedRead: (conversationId: string) => void;
  onRefreshInbox: () => void;
}) {
  const { socket } = useRealtime();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const forceScrollRef = useRef(true);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const pendingReadIdRef = useRef<string | null>(null);
  const readTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flushMarkRead = useCallback(() => {
    if (document.hidden) return;
    const messageId = pendingReadIdRef.current;
    if (!messageId) return;
    pendingReadIdRef.current = null;
    void markChatConversationRead(conversationId, messageId)
      .then(() => onMarkedRead(conversationId))
      .catch(() => {});
  }, [conversationId, onMarkedRead]);

  const scheduleMarkRead = useCallback(
    (messageId: string | undefined) => {
      if (!messageId) return;
      pendingReadIdRef.current = messageId;
      if (document.hidden) return;
      if (readTimerRef.current) clearTimeout(readTimerRef.current);
      readTimerRef.current = setTimeout(() => {
        readTimerRef.current = null;
        flushMarkRead();
      }, 300);
    },
    [flushMarkRead],
  );

  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) flushMarkRead();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (readTimerRef.current) clearTimeout(readTimerRef.current);
    };
  }, [flushMarkRead]);

  // Load initial messages (or reload on retry / socket reconnect) and mark the thread read.
  useEffect(() => {
    const controller = new AbortController();

    getChatMessages(conversationId, null, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        forceScrollRef.current = true;
        seenMessageIdsRef.current = new Set(page.messages.map((item) => item.id));
        setMessages(page.messages);
        setNextCursor(page.hasMore ? page.nextCursor : null);
        setError(null);
        setLoading(false);

        const lastMessage = page.messages.at(-1);
        if (lastMessage) {
          scheduleMarkRead(lastMessage.id);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(getErrorMessage(err));
        setLoading(false);
      });

    return () => controller.abort();
  }, [conversationId, reloadCount, scheduleMarkRead]);

  // Join this conversation's Socket.IO room and append live incoming messages.
  useEffect(() => {
    if (!socket) return;

    let connectedOnce = false;
    const handleConnect = () => {
      socket.emit("conversation.join", { conversationId });
      if (connectedOnce) {
        setReloadCount((count) => count + 1);
      }
      connectedOnce = true;
    };

    const handleMessageCreated = (message: ChatMessage) => {
      if (message.conversationId !== conversationId) return;
      if (seenMessageIdsRef.current.has(message.id)) return;
      seenMessageIdsRef.current.add(message.id);

      setMessages((prev) =>
        prev.some((item) => item.id === message.id) ? prev : [...prev, message],
      );
      onMessageActivity(message);
      if (message.senderId !== currentUserId) {
        scheduleMarkRead(message.id);
      }
    };

    const handleSocketException = (payload: unknown) => {
      if (
        typeof payload === "object" &&
        payload !== null &&
        "message" in payload &&
        typeof payload.message === "string"
      ) {
        toast.error(payload.message);
      }
    };

    if (socket.connected) handleConnect();
    socket.on("connect", handleConnect);
    socket.on("message.created", handleMessageCreated);
    socket.on("exception", handleSocketException);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("message.created", handleMessageCreated);
      socket.off("exception", handleSocketException);
      if (socket.connected) {
        socket.emit("conversation.leave", { conversationId });
      }
    };
  }, [socket, conversationId, currentUserId, onMessageActivity, scheduleMarkRead]);

  // Scroll to bottom on initial load, own sent messages, or when already near the bottom.
  const latestMessage = messages.at(-1) ?? null;
  const latestMessageId = latestMessage?.id ?? null;
  const latestIsMine = latestMessage?.senderId === currentUserId;
  useEffect(() => {
    if (!latestMessageId) return;
    if (forceScrollRef.current || latestIsMine || isNearBottomRef.current) {
      forceScrollRef.current = false;
      bottomRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [latestMessageId, latestIsMine]);

  function handleScroll() {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const distanceFromBottom =
      scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    isNearBottomRef.current = distanceFromBottom <= NEAR_BOTTOM_PX;
  }

  function handleRetry() {
    setLoading(true);
    setError(null);
    setReloadCount((count) => count + 1);
  }

  function handleMessageSent(message: ChatMessage) {
    forceScrollRef.current = true;
    seenMessageIdsRef.current.add(message.id);
    setMessages((prev) =>
      prev.some((item) => item.id === message.id) ? prev : [...prev, message],
    );
    onMessageActivity(message);
  }

  async function loadOlderMessages() {
    if (!nextCursor || loadingOlder) return;
    const scroller = scrollerRef.current;
    const previousHeight = scroller?.scrollHeight ?? 0;

    setLoadingOlder(true);
    try {
      const page = await getChatMessages(conversationId, nextCursor);
      for (const item of page.messages) {
        seenMessageIdsRef.current.add(item.id);
      }
      setMessages((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const older = page.messages.filter((item) => !existingIds.has(item.id));
        return [...older, ...prev];
      });
      setNextCursor(page.hasMore ? page.nextCursor : null);

      if (scroller) {
        requestAnimationFrame(() => {
          scroller.scrollTop += scroller.scrollHeight - previousHeight;
        });
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingOlder(false);
    }
  }

  const title = userName(participant);
  const participantAvatarUrl = getAvatarUrl(participant?.profile?.imageUrl);
  const isOnline = canSendMessage && Boolean(participant?.isOnline);
  const disabledMessage = !canSendMessage ? getDisabledMessage(disabledReason) : null;

  return (
    <section
      aria-label={`Conversation with ${title}`}
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
    >
      <header className="flex min-h-16 items-center gap-3 border-b border-border/60 px-4 sm:px-5">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Back to conversations"
          onClick={onBack}
        >
          <ArrowLeft aria-hidden="true" />
        </Button>
        <Avatar className="size-10">
          {participantAvatarUrl && <AvatarImage src={participantAvatarUrl} alt="" />}
          <AvatarFallback>{initials(title)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold">{title}</h2>
          {canSendMessage ? (
            <p
              role="status"
              aria-live="polite"
              className={`flex items-center gap-1.5 text-xs ${
                isOnline ? "text-emerald-400" : "text-muted-foreground"
              }`}
            >
              <span
                aria-hidden="true"
                className={`size-2 shrink-0 rounded-full ${
                  isOnline ? "bg-emerald-500" : "bg-muted-foreground/60"
                }`}
              />
              <span>{isOnline ? "Online" : "Offline"}</span>
            </p>
          ) : (
            <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
              {getDisabledStatusLabel(disabledReason)}
            </p>
          )}
        </div>
      </header>

      <div
        ref={scrollerRef}
        role="log"
        aria-label="Conversation messages"
        onScroll={handleScroll}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4"
      >
        {loading && (
          <div role="status" aria-label="Loading messages" aria-busy="true" className="space-y-5 p-5">
            <Skeleton className="ml-auto h-16 w-2/3 rounded-2xl" />
            <Skeleton className="h-16 w-2/3 rounded-2xl" />
            <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
          </div>
        )}

        {!loading && error && (
          <Empty className="flex-1 border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <AlertCircle aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Messages couldn’t load</EmptyTitle>
              <EmptyDescription>{error}</EmptyDescription>
            </EmptyHeader>
            <Button variant="outline" size="sm" onClick={handleRetry}>
              Try again
            </Button>
          </Empty>
        )}

        {!loading && !error && messages.length === 0 && (
          <Empty className="flex-1 border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageCircle aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>No messages yet</EmptyTitle>
              <EmptyDescription>
                {disabledMessage ?? "Send a message to start the conversation."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {!loading && !error && messages.length > 0 && (
          <div className="mt-auto flex flex-col gap-3 py-4">
            {nextCursor && (
              <div className="flex justify-center">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={loadingOlder}
                  onClick={() => void loadOlderMessages()}
                >
                  {loadingOlder && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                  Load older messages
                </Button>
              </div>
            )}

            {messages.map((message, index) => {
              const previous = index > 0 ? messages[index - 1] : null;
              const showDate =
                !previous ||
                new Date(message.createdAt).toDateString() !==
                  new Date(previous.createdAt).toDateString();
              const isMine = message.senderId === currentUserId;
              const senderName = isMine ? "You" : userName(message.sender);
              const senderAvatarUrl = getAvatarUrl(message.sender.profile?.imageUrl);
              const align = isMine ? "end" : "start";

              return (
                <div key={message.id} className="flex min-w-0 flex-col gap-3">
                  {showDate && (
                    <div className="flex items-center gap-3 py-1" aria-label={formatDate(message.createdAt)}>
                      <span className="h-px flex-1 bg-border/60" />
                      <time
                        dateTime={message.createdAt}
                        className="text-[11px] font-medium text-muted-foreground"
                      >
                        {formatDate(message.createdAt)}
                      </time>
                      <span className="h-px flex-1 bg-border/60" />
                    </div>
                  )}

                  <Message align={align} className="gap-2">
                    {!isMine && (
                      <MessageAvatar>
                        <Avatar className="size-8">
                          {senderAvatarUrl && <AvatarImage src={senderAvatarUrl} alt="" />}
                          <AvatarFallback>{initials(senderName)}</AvatarFallback>
                        </Avatar>
                      </MessageAvatar>
                    )}
                    <MessageContent className="max-w-[min(82%,34rem)] gap-1">
                      <MessageHeader className="gap-2">
                        <span>{senderName}</span>
                        <time dateTime={message.createdAt} className="font-normal">
                          {formatMessageTime(message.createdAt)}
                        </time>
                      </MessageHeader>
                      <Bubble align={align} variant={isMine ? "default" : "muted"}>
                        <BubbleContent className="whitespace-pre-wrap">
                          {message.content ?? (
                            <span className="italic opacity-75">This message was deleted</span>
                          )}
                        </BubbleContent>
                      </Bubble>
                    </MessageContent>
                  </Message>
                </div>
              );
            })}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <MessageComposer
        conversationId={conversationId}
        disabled={!canSendMessage}
        disabledMessage={disabledMessage}
        onSent={handleMessageSent}
        onSendFailed={onRefreshInbox}
      />
    </section>
  );
}

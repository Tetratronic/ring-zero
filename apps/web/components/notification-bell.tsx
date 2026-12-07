"use client";

import Link from "next/link";
import { Bell, CheckCheck, MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useRealtime } from "@/components/realtime-provider";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { apiFetch } from "@/lib/api-client";
import type { RealtimeSocket } from "@/lib/realtime-socket";

type NotificationItem = {
  id: string;
  actor: { username: string };
  text: string;
  href: string;
  read: boolean;
  createdAt: string;
};

type Inbox = {
  items: NotificationItem[];
  unreadCount: number;
  hasUnreadMessages: boolean;
};

const NOTIFICATION_DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const ROW_CLASS =
  "flex items-start gap-2 rounded-md px-2.5 py-2 text-sm hover:bg-muted focus-visible:outline-ring";

function safeInternalHref(href: string): string {
  return href.startsWith("/") && !href.startsWith("//") ? href : "/dashboard";
}

export function NotificationBell() {
  const { socket, user } = useRealtime();
  return socket && user ? <InboxBell key={user.id} socket={socket} /> : null;
}

function InboxBell({ socket }: { socket: RealtimeSocket }) {
  const [open, setOpen] = useState(false);
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [error, setError] = useState("");
  const reloadRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const res = await apiFetch("/notifications", { signal });
        if (!res.ok) throw new Error();
        const data: Inbox = await res.json();
        if (!signal.aborted) {
          setInbox(data);
          setError("");
        }
      } catch {
        if (!signal.aborted) setError("Couldn’t load notifications.");
      }
    }

    function refresh() {
      clearTimeout(timer);
      timer = setTimeout(load, 80);
    }

    reloadRef.current = refresh;
    refresh();
    socket.on("connect", refresh);
    socket.on("notifications.changed", refresh);

    return () => {
      reloadRef.current = null;
      socket.off("connect", refresh);
      socket.off("notifications.changed", refresh);
      clearTimeout(timer);
      controller?.abort();
    };
  }, [socket]);

  async function markRead(id?: string) {
    setInbox((current) => {
      if (!current) return current;
      if (!id) {
        return {
          ...current,
          unreadCount: 0,
          items: current.items.map((item) => (item.read ? item : { ...item, read: true })),
        };
      }
      const target = current.items.find((item) => item.id === id);
      if (!target || target.read) return current;
      return {
        ...current,
        unreadCount: Math.max(0, current.unreadCount - 1),
        items: current.items.map((item) => (item.id === id ? { ...item, read: true } : item)),
      };
    });

    try {
      const path = id ? `/notifications/${encodeURIComponent(id)}/read` : "/notifications/read";
      const res = await apiFetch(path, { method: "PATCH" });
      if (!res.ok) throw new Error();
      if (!id) toast.success("Notifications marked as read.");
    } catch {
      const message = "Couldn’t mark notifications as read.";
      setError(message);
      toast.error(message);
      reloadRef.current?.();
    }
  }

  const unread = inbox ? inbox.unreadCount + Number(inbox.hasUnreadMessages) : 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {unread > 0 ? `${unread} unread notifications` : ""}
      </span>
      <PopoverTrigger
        render={<Button variant="ghost" size="icon" className="relative" />}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      >
        <Bell aria-hidden="true" />
        {unread > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="dark app-theme w-80 max-w-[calc(100vw-2rem)] gap-1">
        <div className="flex items-center justify-between border-b border-border px-2 pb-2">
          <PopoverTitle>Notifications</PopoverTitle>
          {inbox && inbox.unreadCount > 0 ? (
            <Button variant="ghost" size="xs" onClick={() => void markRead()}>
              <CheckCheck aria-hidden="true" /> Mark activity read
            </Button>
          ) : null}
        </div>
        {error ? (
          <div role="alert" className="flex items-center justify-between px-2 py-1 text-sm">
            {error}
            <Button variant="ghost" size="xs" onClick={() => reloadRef.current?.()}>
              Reload
            </Button>
          </div>
        ) : null}
        <div className="max-h-80 overflow-y-auto">
          {inbox?.hasUnreadMessages ? (
            <Link href="/chat" className={ROW_CLASS} onClick={() => setOpen(false)}>
              <MessageCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              You have new messages
            </Link>
          ) : null}
          {inbox?.items.map((item) => (
            <Link
              key={item.id}
              href={safeInternalHref(item.href)}
              className={ROW_CLASS}
              onClick={() => {
                if (!item.read) void markRead(item.id);
                setOpen(false);
              }}
            >
              <span
                aria-hidden="true"
                className={`mt-1.5 size-2 shrink-0 rounded-full ${item.read ? "bg-transparent" : "bg-primary"}`}
              />
              <span>
                {!item.read ? <span className="sr-only">Unread. </span> : null}
                <strong>@{item.actor.username}</strong> {item.text}
                <time dateTime={item.createdAt} className="mt-0.5 block text-xs text-muted-foreground">
                  {NOTIFICATION_DATE_FORMAT.format(new Date(item.createdAt))}
                </time>
              </span>
            </Link>
          ))}
          {!error && !inbox?.items.length && !inbox?.hasUnreadMessages ? (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
              {inbox ? "No notifications yet." : "Loading notifications…"}
            </p>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

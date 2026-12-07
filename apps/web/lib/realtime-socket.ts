import { io, type Socket } from "socket.io-client";
import { API_URL } from "@/lib/api";
import type { ChatMessage } from "@/lib/chat-api";

export type ServerEvents = {
  "notifications.changed": (href?: string) => void;
  "friends.presence.changed": (payload: { userId: string; isOnline: boolean }) => void;
  "message.created": (message: ChatMessage) => void;
  exception: (payload: unknown) => void;
};

export type ClientEvents = {
  "conversation.join": (payload: { conversationId: string }) => void;
  "conversation.leave": (payload: { conversationId: string }) => void;
};

export type RealtimeSocket = Socket<ServerEvents, ClientEvents>;

export function createRealtimeSocket(): RealtimeSocket {
  const apiOrigin = new URL(API_URL, window.location.origin).origin;
  return io(apiOrigin, {
    withCredentials: true,
    autoConnect: false,
  }) as RealtimeSocket;
}

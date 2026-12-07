import { apiFetch } from "@/lib/api-client";

export type ChatUser = {
  id: string;
  username: string;
  profile: {
    name: string | null;
    lastName?: string | null;
    imageUrl: string | null;
  } | null;
};

export type ChatMessagePreview = {
  id: string;
  content: string | null;
  type: "TEXT";
  createdAt: string;
  senderId: string;
  sender: Pick<ChatUser, "id" | "username">;
};

export type ChatDisabledReason = "NOT_FRIENDS" | "BLOCKED" | "UNAVAILABLE";

export type ChatConversation = {
  conversationId: string;
  type: "DIRECT";
  title: string | null;
  lastMessageAt: string | null;
  updatedAt: string;
  unreadCount: number;
  lastMessage: ChatMessagePreview | null;
  canSendMessage: boolean;
  disabledReason: ChatDisabledReason | null;
  participant: (ChatUser & { isOnline: boolean }) | null;
};

export type ChatConversationPage = {
  conversations: ChatConversation[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  content: string | null;
  type: "TEXT";
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  sender: ChatUser;
};

export type ChatMessagePage = {
  conversationId: string;
  messages: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type ChatReadState = {
  conversationId: string;
  readAt: string;
  readMessageId: string | null;
};

async function getErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "message" in body) {
      const message = body.message;
      if (typeof message === "string") return message;
      if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
        return message.join(", ");
      }
    }
  } catch {
    // Non-JSON errors fall back to the HTTP status message below.
  }

  return `Chat request failed (${response.status})`;
}

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await apiFetch(path, options);
  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }
  return response.json() as Promise<T>;
}

export function listChatConversations(
  signal?: AbortSignal,
): Promise<ChatConversationPage> {
  return requestJson("/chat/conversations?limit=100", { signal });
}

export function createDirectConversation(
  otherUserId: string,
): Promise<{ id: string }> {
  return requestJson("/chat/conversations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ otherUserId }),
  });
}

export function getChatMessages(
  conversationId: string,
  cursor?: string | null,
  signal?: AbortSignal,
): Promise<ChatMessagePage> {
  const params = new URLSearchParams({ limit: "30" });
  if (cursor) params.set("cursor", cursor);
  return requestJson(
    `/chat/conversations/${encodeURIComponent(conversationId)}/messages?${params.toString()}`,
    { signal },
  );
}

export function sendChatMessage(
  conversationId: string,
  content: string,
): Promise<ChatMessage> {
  return requestJson(`/chat/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });
}

export function markChatConversationRead(
  conversationId: string,
  lastReadMessageId?: string,
  signal?: AbortSignal,
): Promise<ChatReadState> {
  return requestJson(`/chat/conversations/${encodeURIComponent(conversationId)}/read`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(lastReadMessageId ? { lastReadMessageId } : {}),
    signal,
  });
}

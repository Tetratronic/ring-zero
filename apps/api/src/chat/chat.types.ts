import { ConversationType, MessageType, Prisma } from '@prisma/client';

export const ChatClientEvent = {
  ConversationJoin: 'conversation.join',
  ConversationLeave: 'conversation.leave',
} as const;

export const ChatServerEvent = {
  MessageCreated: 'message.created',
} as const;

export const chatMessageSelect = {
  id: true,
  conversationId: true,
  senderId: true,
  content: true,
  type: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  sender: {
    select: {
      id: true,
      username: true,
      profile: { select: { name: true, lastName: true, imageUrl: true } },
    },
  },
} satisfies Prisma.MessageSelect;

export type ChatMessagePayload = Prisma.MessageGetPayload<{
  select: typeof chatMessageSelect;
}>;

export interface ChatUserSummary {
  id: string;
  username: string;
  profile: {
    name: string | null;
    lastName: string | null;
    imageUrl: string | null;
  } | null;
}

export interface ChatMessagePreview {
  id: string;
  content: string | null;
  type: MessageType;
  createdAt: Date;
  senderId: string;
  sender: Pick<ChatUserSummary, 'id' | 'username'>;
}

export type ChatDisabledReason = 'NOT_FRIENDS' | 'BLOCKED' | 'UNAVAILABLE';

export interface ChatConversationSummary {
  conversationId: string;
  type: ConversationType;
  title: string | null;
  lastMessageAt: Date | null;
  updatedAt: Date;
  unreadCount: number;
  lastMessage: ChatMessagePreview | null;
  canSendMessage: boolean;
  disabledReason: ChatDisabledReason | null;
  participant: (ChatUserSummary & { isOnline: boolean }) | null;
}

export interface ChatConversationPage {
  conversations: ChatConversationSummary[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ChatMessagePage {
  conversationId: string;
  messages: ChatMessagePayload[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ChatReadStatePayload {
  conversationId: string;
  readAt: Date;
  readMessageId: string | null;
}

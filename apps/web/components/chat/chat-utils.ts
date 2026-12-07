import type { Friendship, FriendUser } from "@/app/(community)/friends/types";
import type { ChatConversation, ChatDisabledReason } from "@/lib/chat-api";
import { getShortInitials } from "@/lib/display-helpers";

export function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function userName(user: FriendUser | ChatConversation["participant"] | null | undefined) {
  const full = [user?.profile?.name?.trim(), user?.profile?.lastName?.trim()]
    .filter(Boolean)
    .join(" ");
  return full || user?.username || "Unknown user";
}

export function initials(name: string) {
  return getShortInitials(name);
}

export function formatTime(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const sameDay = new Date().toDateString() === date.toDateString();
  return new Intl.DateTimeFormat(undefined, sameDay
    ? { hour: "numeric", minute: "2-digit" }
    : { month: "short", day: "numeric" }).format(date);
}

export function formatMessageTime(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function friendDisplayName(friend: Friendship["friend"]) {
  return userName(friend);
}

export function getDisabledMessage(reason: ChatDisabledReason | null | undefined): string {
  switch (reason) {
    case "BLOCKED":
      return "You can’t send messages in this conversation because one user has blocked the other.";
    case "NOT_FRIENDS":
      return "You are no longer friends with this user. Add them as a friend again to send messages.";
    default:
      return "You can no longer send messages in this conversation.";
  }
}

export function getDisabledStatusLabel(reason: ChatDisabledReason | null | undefined): string {
  switch (reason) {
    case "BLOCKED":
      return "Blocked";
    case "NOT_FRIENDS":
      return "Not friends";
    default:
      return "Read-only";
  }
}

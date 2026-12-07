import { withMutationToast } from "@/lib/mutation-notifications";
import { apiFetch } from "@/lib/api-client";
import type { BlockedUser, Friendship, FriendshipStatus, FriendUser } from "./types";

type FriendshipRecord = {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: FriendshipStatus;
  createdAt: string;
  updatedAt: string;
};

type BlockRecord = {
  id: string;
  blockerId: string;
  blockedId: string;
  createdAt: string;
};

async function getErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "message" in body) {
      const message = body.message;
      if (typeof message === "string")
        return message;
      // Handle the case where the message is an array of strings
      if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
        return message.join(", ");
      }
    }
  } catch {
    // Non-JSON error responses use the status fallback below.
  }

  return `Request failed (${response.status})`;
}

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  // apiFetch: Wrapper function use to make API requests to the backend
  const response = await apiFetch(path, options);
  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }
  return response.json() as Promise<T>;
}

export function getFriends(signal?: AbortSignal): Promise<Friendship[]> {
  return requestJson("/friends", signal ? { signal } : undefined);
}

export function sendFriendRequest(addresseeId: string): Promise<FriendshipRecord & { addressee: FriendUser }> {
  return withMutationToast(
    requestJson<FriendshipRecord & { addressee: FriendUser }>("/friends/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addresseeId }),
    }),
    "Friend request sent.",
  );
}

export function acceptFriendRequest(requestId: string): Promise<FriendshipRecord> {
  return withMutationToast(
    requestJson<FriendshipRecord>(`/friends/${encodeURIComponent(requestId)}/accept`, {
      method: "PATCH",
    }),
    "Friend request accepted.",
  );
}

export function rejectFriendRequest(requestId: string, action: "decline" | "cancel" = "decline"): Promise<FriendshipRecord> {
  return withMutationToast(
    requestJson<FriendshipRecord>(`/friends/${encodeURIComponent(requestId)}`, {
      method: "DELETE",
    }),
    action === "cancel" ? "Friend request cancelled." : "Friend request declined.",
  );
}

export function removeFriend(friendshipId: string): Promise<FriendshipRecord> {
  return withMutationToast(
    requestJson<FriendshipRecord>(`/friends/${encodeURIComponent(friendshipId)}`, {
      method: "DELETE",
    }),
    "Friend removed.",
  );
}

export function getBlockedUsers(signal?: AbortSignal): Promise<BlockedUser[]> {
  return requestJson("/friends/blocked", signal ? { signal } : undefined);
}

export function blockUser(targetUserId: string): Promise<BlockRecord> {
  return withMutationToast(
    requestJson<BlockRecord>(`/friends/block/${encodeURIComponent(targetUserId)}`, {
      method: "POST",
    }),
    "User blocked.",
  );
}

export function unblockUser(targetUserId: string): Promise<BlockRecord> {
  return withMutationToast(
    requestJson<BlockRecord>(`/friends/block/${encodeURIComponent(targetUserId)}`, {
      method: "DELETE",
    }),
    "User unblocked.",
  );
}

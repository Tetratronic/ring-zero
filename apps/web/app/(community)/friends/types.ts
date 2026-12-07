export type FriendshipStatus = "PENDING" | "ACCEPTED";

export type FriendProfile = {
  id?: string;
  name?: string | null;
  lastName?: string | null;
  imageUrl?: string | null;
};

export type FriendUser = {
  id: string;
  username: string;
  profile: FriendProfile | null;
};

export type Friendship = {
  friendshipId: string;
  status: FriendshipStatus;
  createdAt: string;
  friend: FriendUser & { isOnline: boolean };
};

type FriendRequestBase = {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: FriendshipStatus;
  createdAt: string;
  updatedAt: string;
};

export type IncomingFriendRequest = FriendRequestBase & {
  requester: FriendUser;
};

export type OutgoingFriendRequest = FriendRequestBase & {
  addressee: FriendUser;
};

export type BlockedUser = {
  blockId: string;
  createdAt: string;
  user: FriendUser;
};

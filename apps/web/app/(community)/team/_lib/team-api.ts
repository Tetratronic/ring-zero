import { ApiError, apiFetch, extractApiMessage } from "@/lib/api-client";
import { withMutationToast } from "@/lib/mutation-notifications";
import type {
  MyJoinRequest,
  SearchUser,
  Team,
  TeamMember,
  TeamPostsPage,
  TeamRequest,
  TeamRole,
  TeamSummary,
} from "./types";

/* ------------------------------------------------------------------ */
/* Centralized endpoints (apiFetch adds API_URL and cookies)          */
/* ------------------------------------------------------------------ */

export const TEAM_ENDPOINTS = {
  listAll: "/team/all",
  listByStatus: (open: boolean) => `/team/status?status=${open}`,
  listMine: "/team/me",
  search: (name: string) => `/team/search?name=${encodeURIComponent(name)}`,
  create: "/team/create",
  byIdOrSlug: (idOrSlug: string) => `/team/${encodeURIComponent(idOrSlug)}`,
  members: (teamId: string) => `/team/${encodeURIComponent(teamId)}/members`,
  removeMember: (teamId: string, userId: string) =>
    `/team/${encodeURIComponent(teamId)}/member/${encodeURIComponent(userId)}`,
  changeRole: (teamId: string, userId: string) =>
    `/team/${encodeURIComponent(teamId)}/${encodeURIComponent(userId)}/owner`,
  leave: (teamId: string) => `/team/${encodeURIComponent(teamId)}/leave`,

  // Avatars
  uploadTeamAvatar: (teamId: string) => `/avatar/${encodeURIComponent(teamId)}`,
  deleteAvatar: (teamId: string) => `/avatar/team/${encodeURIComponent(teamId)}`,

  // Invitations
  searchUsers: (query: string) => `/profile/search?name=${encodeURIComponent(query)}`,
  sendInvite: (teamId: string, userId: string) =>
    `/team-invite/${encodeURIComponent(teamId)}/${encodeURIComponent(userId)}`,
  teamInvitations: (teamId: string) =>
    `/team-invite/${encodeURIComponent(teamId)}/teamRequests`,
  cancelInvitation: (teamId: string, inviteId: string) =>
    `/team-invite/${encodeURIComponent(teamId)}/${encodeURIComponent(inviteId)}/cancel`,
  myInvitations: "/team-invite/userRequests",
  acceptInvitation: (id: string) => `/team-invite/${encodeURIComponent(id)}/accept`,
  rejectInvitation: (id: string) => `/team-invite/${encodeURIComponent(id)}/reject`,

  // Join requests
  joinRequests: (teamId: string) => `/team/${encodeURIComponent(teamId)}/team-join`,
  myJoinRequest: (teamId: string) => `/team/${encodeURIComponent(teamId)}/team-join/me`,
  cancelJoinRequest: (teamId: string) => `/team/${encodeURIComponent(teamId)}/team-join/cancel`,
  acceptJoinRequest: (teamId: string, requestId: string) =>
    `/team/${encodeURIComponent(teamId)}/team-join/${encodeURIComponent(requestId)}/accept`,
  rejectJoinRequest: (teamId: string, requestId: string) =>
    `/team/${encodeURIComponent(teamId)}/team-join/${encodeURIComponent(requestId)}/reject`,

  // Posts
  teamPosts: (teamId: string, page: number, pageSize: number) =>
    `/posts/team/${encodeURIComponent(teamId)}?page=${page}&pageSize=${pageSize}`,
} as const;

/* ------------------------------------------------------------------ */
/* Small HTTP helpers                                                 */
/* ------------------------------------------------------------------ */

async function requestJson<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(path, init);
  const text = await response.text();
  const body = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    throw new ApiError(
      extractApiMessage(body, "Could not complete the team request."),
      response.status,
    );
  }
  return body as T;
}

function jsonInit(method: "POST" | "PATCH" | "DELETE", body?: unknown): RequestInit {
  if (body === undefined) return { method };
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

/* ------------------------------------------------------------------ */
/* Unified team API                                                   */
/* ------------------------------------------------------------------ */

export const teamApi = {
  /* ---------- Listing & discovery ---------- */
  listAll(signal?: AbortSignal) {
    return requestJson<TeamSummary[]>(TEAM_ENDPOINTS.listAll, { signal });
  },

  listByStatus(open: boolean, signal?: AbortSignal) {
    return requestJson<TeamSummary[]>(TEAM_ENDPOINTS.listByStatus(open), { signal });
  },

  listMine(signal?: AbortSignal) {
    return requestJson<TeamSummary[]>(TEAM_ENDPOINTS.listMine, { signal });
  },

  search(name: string, signal?: AbortSignal) {
    return requestJson<TeamSummary[]>(TEAM_ENDPOINTS.search(name), { signal });
  },

  /* ---------- Team CRUD ---------- */
  async getTeam(idOrSlug: string, signal?: AbortSignal): Promise<Team> {
    const data = await requestJson<Team | Team[]>(TEAM_ENDPOINTS.byIdOrSlug(idOrSlug), { signal });
    const team = Array.isArray(data) ? data[0] : data;
    if (!team) throw new Error("Team not found.");
    return team;
  },

  create(payload: unknown) {
    return withMutationToast(
      requestJson<Team>(TEAM_ENDPOINTS.create, jsonInit("POST", payload)),
      "Team created.",
    );
  },

  update(teamId: string, payload: unknown) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.byIdOrSlug(teamId), jsonInit("PATCH", payload)),
      "Team updated.",
    );
  },

  remove(teamId: string) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.byIdOrSlug(teamId), jsonInit("DELETE")),
      "Team deleted.",
    );
  },

  leave(teamId: string) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.leave(teamId), jsonInit("POST")),
      "You left the team.",
    );
  },

  /* ---------- Team avatar ---------- */
  uploadTeamImage(teamId: string, file: File) {
    const body = new FormData();
    body.append("image", file);

    const upload = requestJson<{ imageUrl?: string }>(TEAM_ENDPOINTS.uploadTeamAvatar(teamId), {
      method: "POST",
      body,
    }).then((image) => {
      if (!image?.imageUrl) throw new Error("Could not upload the team image.");
      return image.imageUrl;
    });

    return withMutationToast(upload, "Team image updated.");
  },

  deleteAvatar(teamId: string) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.deleteAvatar(teamId), jsonInit("DELETE")),
      "Team image deleted.",
    );
  },

  /* ---------- Members ---------- */
  async getMembers(teamId: string, signal?: AbortSignal): Promise<TeamMember[]> {
    const data = await requestJson<TeamMember[] | { member: TeamMember[] }>(
      TEAM_ENDPOINTS.members(teamId),
      { signal },
    );
    return Array.isArray(data) ? data : (data?.member ?? []);
  },

  removeMember(teamId: string, userId: string) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.removeMember(teamId, userId), jsonInit("DELETE")),
      "Member removed.",
    );
  },

  changeStatus(teamId: string, userId: string, status: TeamRole) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.changeRole(teamId, userId), jsonInit("PATCH", { status })),
      status === "OWNER" ? "Team ownership transferred." : "Member role updated.",
    );
  },

  /* ---------- Invitations ---------- */
  searchUsers(query: string, signal?: AbortSignal) {
    return requestJson<SearchUser[]>(TEAM_ENDPOINTS.searchUsers(query), { signal });
  },

  invite(teamId: string, userId: string) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.sendInvite(teamId, userId), jsonInit("POST")),
      "Team invitation sent.",
    );
  },

  getTeamInvitations(teamId: string, signal?: AbortSignal) {
    return requestJson<TeamRequest[]>(TEAM_ENDPOINTS.teamInvitations(teamId), { signal });
  },

  cancelInvitation(teamId: string, inviteId: string) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.cancelInvitation(teamId, inviteId), jsonInit("PATCH")),
      "Invitation cancelled.",
    );
  },

  acceptInvitation(id: string) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.acceptInvitation(id), jsonInit("PATCH")),
      "Invitation accepted.",
    );
  },

  rejectInvitation(id: string) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.rejectInvitation(id), jsonInit("PATCH")),
      "Invitation declined.",
    );
  },

  /* ---------- Join requests ---------- */
  getJoinRequests(teamId: string, signal?: AbortSignal) {
    return requestJson<TeamRequest[]>(TEAM_ENDPOINTS.joinRequests(teamId), { signal });
  },

  getMyJoinRequest(teamId: string, signal?: AbortSignal) {
    return requestJson<MyJoinRequest | null>(TEAM_ENDPOINTS.myJoinRequest(teamId), { signal });
  },

  sendJoinRequest(teamId: string) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.joinRequests(teamId), jsonInit("POST")),
      "Join request sent.",
    );
  },

  cancelJoinRequest(teamId: string) {
    return withMutationToast(
      requestJson(TEAM_ENDPOINTS.cancelJoinRequest(teamId), jsonInit("PATCH")),
      "Join request cancelled.",
    );
  },

  answerJoinRequest(teamId: string, requestId: string, accept: boolean) {
    const path = accept
      ? TEAM_ENDPOINTS.acceptJoinRequest(teamId, requestId)
      : TEAM_ENDPOINTS.rejectJoinRequest(teamId, requestId);

    return withMutationToast(
      requestJson(path, jsonInit("PATCH")),
      accept ? "Join request accepted." : "Join request declined.",
    );
  },

  /* ---------- Team posts ---------- */
  getTeamPosts(teamId: string, page: number, pageSize: number, signal?: AbortSignal) {
    return requestJson<TeamPostsPage>(TEAM_ENDPOINTS.teamPosts(teamId, page, pageSize), { signal });
  },
};

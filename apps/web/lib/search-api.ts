import { apiFetch } from "@/lib/api-client";
import type { Post } from "@/lib/posts-api";

export type SearchSort = "newest" | "oldest" | "liked" | "commented";
export type SearchSource = "all" | "team" | "user";

export type SearchPage<T> = {
  data: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
  nextPage: number | null;
};

export type SearchResponse = SearchPage<Post>;

export type SearchUser = {
  id: string;
  username: string;
  profile: {
    id: string;
    name: string | null;
    lastName: string | null;
    imageUrl: string | null;
    headline: string | null;
    country: string | null;
    level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXPERT" | null;
  } | null;
};

export type SearchTeam = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  category: string[];
  country: string | null;
  status: boolean;
  tagline: string | null;
  memberCount: number;
};

export type UserSearchResponse = SearchPage<SearchUser>;
export type TeamSearchResponse = SearchPage<SearchTeam>;

export type SearchInput = {
  q?: string;
  page?: number;
  category?: string | null;
  source?: SearchSource;
  sort?: SearchSort;
  hasImage?: boolean;
  signal?: AbortSignal;
};

export type SimpleSearchInput = {
  q?: string;
  page?: number;
  limit?: number;
  signal?: AbortSignal;
};

async function requestSearch<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await apiFetch(path, { signal });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { message?: string | string[] };
      const first = Array.isArray(body.message) ? body.message[0] : body.message;
      if (typeof first === "string") message = first;
    } catch {
      // Ignore non-JSON error bodies.
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

function buildParams(input: { q?: string; page?: number; limit?: number }) {
  const params = new URLSearchParams({
    page: String(input.page ?? 1),
    limit: String(input.limit ?? 12),
  });

  if (input.q) params.set("q", input.q);
  return params;
}

export function searchPosts(input: SearchInput = {}): Promise<SearchResponse> {
  const params = buildParams({ q: input.q, page: input.page, limit: 10 });
  params.set("sort", input.sort ?? "newest");
  params.set("source", input.source ?? "all");

  if (input.category) params.set("category", input.category);
  if (input.hasImage) params.set("hasImage", "true");

  return requestSearch<SearchResponse>(`/search?${params.toString()}`, input.signal);
}

export function searchUsers(input: SimpleSearchInput = {}): Promise<UserSearchResponse> {
  const params = buildParams(input);
  return requestSearch<UserSearchResponse>(
    `/search/users?${params.toString()}`,
    input.signal,
  );
}

export function searchTeams(input: SimpleSearchInput = {}): Promise<TeamSearchResponse> {
  const params = buildParams(input);
  return requestSearch<TeamSearchResponse>(
    `/search/teams?${params.toString()}`,
    input.signal,
  );
}
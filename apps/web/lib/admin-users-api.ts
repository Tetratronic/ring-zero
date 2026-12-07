import { apiFetch } from "@/lib/api-client";
import { withMutationToast } from "@/lib/mutation-notifications";
import type { GlobalRole } from "@/lib/auth";

export type { GlobalRole } from "@/lib/auth";

export type AdminUser = {
  id: string;
  email: string | null;
  username: string;
  role: GlobalRole;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  profile: {
    id: string;
    name: string | null;
    lastName: string | null;
    imageUrl: string | null;
  } | null;
};

export type UsersPage = {
  data: AdminUser[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
  nextPage: number | null;
};

export type CreateAdminUserInput = {
  email: string;
  username: string;
  password: string;
  role?: GlobalRole;
};

export type UpdateAdminUserInput = {
  email?: string;
  username?: string;
  password?: string;
  role?: GlobalRole;
};

type ListAdminUsersInput = {
  q?: string;
  page?: number;
  signal?: AbortSignal;
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(path, init);

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { message?: string | string[] };
      const first = Array.isArray(body.message) ? body.message[0] : body.message;
      if (typeof first === "string") message = first;
    } catch {
    }
    throw new Error(message);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function json(method: "POST" | "PATCH", body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function getAdminUsers(input: ListAdminUsersInput = {}): Promise<UsersPage> {
  const params = new URLSearchParams({
    page: String(input.page ?? 1),
    limit: "10",
  });
  if (input.q) params.set("q", input.q);

  return request<UsersPage>(`/admin/users?${params.toString()}`, {
    signal: input.signal,
  });
}

export function getAdminUser(id: string, signal?: AbortSignal): Promise<AdminUser> {
  return request<AdminUser>(`/admin/users/${encodeURIComponent(id)}`, { signal });
}

export function createAdminUser(input: CreateAdminUserInput): Promise<AdminUser> {
  return withMutationToast(
    request<AdminUser>("/admin/users", json("POST", input)),
    "User created.",
  );
}

export function updateAdminUser(
  id: string,
  input: UpdateAdminUserInput,
): Promise<AdminUser> {
  return withMutationToast(
    request<AdminUser>(`/admin/users/${encodeURIComponent(id)}`, json("PATCH", input)),
    "User updated.",
  );
}

export function deleteAdminUser(id: string): Promise<AdminUser> {
  return withMutationToast(
    request<AdminUser>(`/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" }),
    "User deleted.",
  );
}

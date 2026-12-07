import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SERVER_API_URL } from "@/lib/api";
import type { AuthorProfile } from "@/lib/posts-api";

export type GlobalRole = "USER" | "MODERATOR" | "ADMIN";

export type SessionUser = {
  id: string;
  username: string;
  role: GlobalRole;
  profile?: AuthorProfile | null;
};

type RawSessionUser = SessionUser & Record<string, unknown>;

/** Deduplicate server-side session checks within a single React render pass. */
const getServerSessionUser = cache(async (): Promise<SessionUser | null> => {
  const accessToken = (await cookies()).get("access_token")?.value;
  if (!accessToken) return null;

  try {
    const response = await fetch(`${SERVER_API_URL}/auth/me`, {
      headers: { Cookie: `access_token=${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return null;
    const raw = (await response.json()) as RawSessionUser;
    return {
      id: raw.id,
      username: raw.username,
      role: raw.role,
      profile: raw.profile
        ? {
            id: raw.profile.id ?? null,
            name: raw.profile.name ?? null,
            lastName: raw.profile.lastName ?? null,
            imageUrl: raw.profile.imageUrl ?? null,
          }
        : null,
    };
  } catch {
    return null;
  }
});

export async function requireAuthenticated(): Promise<SessionUser> {
  const user = await getServerSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function redirectIfAuthenticated(): Promise<void> {
  const user = await getServerSessionUser();
  if (user) redirect("/dashboard");
}

export async function hasSessionCookie(): Promise<boolean> {
  return (await cookies()).get("has_session")?.value === "1";
}

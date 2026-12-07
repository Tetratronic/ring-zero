"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import { ProfilePosts } from "@/components/profile-posts";
import { apiFetch } from "@/lib/api-client";
import { safeDecodeParam } from "@/lib/display-helpers";
import { ProfileSkeleton, ProfileStatusCard, ProfileView } from "../_components/ProfileView";
import { normalizeProfile, PROFILE_ENDPOINTS, type Profile } from "../_lib/profile-config";
import InviteFeat from "./inviteFeat";

type LoadResult =
  | { status: "ready"; profile: Profile }
  | { status: "not-found" }
  | { status: "error" };

export default function PublicProfilePage() {
  const params = useParams<{ username: string }>();
  const username = safeDecodeParam(params.username);

  const [state, setState] = useState<{ username: string; result: LoadResult } | null>(null);

  useEffect(() => {
    if (!username) return;
    const controller = new AbortController();

    async function loadProfile() {
      try {
        const res = await apiFetch(PROFILE_ENDPOINTS.byUsername(username), {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (res.status === 404) {
          setState({ username, result: { status: "not-found" } });
          return;
        }
        if (!res.ok) throw new Error();

        const profile = normalizeProfile(await res.json());
        if (!controller.signal.aborted) {
          setState({ username, result: { status: "ready", profile } });
        }
      } catch (err) {
        if (controller.signal.aborted || (err as Error)?.name === "AbortError") return;
        setState({ username, result: { status: "error" } });
      }
    }

    void loadProfile();
    return () => controller.abort();
  }, [username]);

  const current = state?.username === username ? state.result : null;

  if (!current) return <ProfileSkeleton />;

  if (current.status === "not-found") {
    return (
      <ProfileStatusCard
        title="Member not found"
        description={`There is no member called “${username}”.`}
        backHref="/search"
        backLabel="Back to members"
      />
    );
  }

  if (current.status === "error") {
    return (
      <ProfileStatusCard
        title="Profile unavailable"
        description="We could not load this profile. Refresh the page to try again."
        backHref="/search"
        backLabel="Back to members"
      />
    );
  }

  const { profile } = current;

  return (
    <ProfileView
      profile={profile}
      showUsername
      actionSlot={<InviteFeat targetUserId={profile.id_user} />}
    >
      <ProfilePosts authorId={profile.id_user} />
    </ProfileView>
  );
}

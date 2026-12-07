"use client";

import { ProfilePosts } from "@/components/profile-posts";
import { useApiResource } from "@/hooks/use-api-resource";
import { ProfileSkeleton, ProfileStatusCard, ProfileView } from "./_components/ProfileView";
import { normalizeProfile, PROFILE_ENDPOINTS } from "./_lib/profile-config";

export default function ProfilePage() {
  const { data, error, loading } = useApiResource<Record<string, unknown>>(PROFILE_ENDPOINTS.me);

  if (loading) return <ProfileSkeleton />;

  if (error || !data) {
    return (
      <ProfileStatusCard
        title="Profile unavailable"
        description="We could not load your profile. Refresh the page to try again."
      />
    );
  }

  const profile = normalizeProfile(data);

  return (
    <ProfileView profile={profile} showEmail showUsername>
      <ProfilePosts authorId={profile.id_user} canManage />
    </ProfileView>
  );
}

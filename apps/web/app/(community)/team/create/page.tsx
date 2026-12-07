"use client";

import { useRouter } from "next/navigation";

import TeamForm from "../_components/TeamForm";
import { teamApi } from "../_lib/team-api";
import { EMPTY_TEAM_FORM } from "../_lib/team-form";

export default function CreateTeamPage() {
  const router = useRouter();

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-8">
      <TeamForm
        title="Create a team"
        description="Fields marked with * are required."
        submitLabel="Create Team"
        slugHint="Used in the team URL. Filled in from the name, but you can edit it."
        initialValues={EMPTY_TEAM_FORM}
        onSubmit={async (payload, pendingImageFile) => {
          const created = await teamApi.create(payload);
          if (pendingImageFile && created?.id) {
            try {
              await teamApi.uploadTeamImage(created.id, pendingImageFile);
            } catch {
              router.push(`/team/${encodeURIComponent(created.slug || created.id)}/settings`);
              return;
            }
          }
          router.push("/team");
        }}
        onCancel={() => router.back()}
      />
    </div>
  );
}

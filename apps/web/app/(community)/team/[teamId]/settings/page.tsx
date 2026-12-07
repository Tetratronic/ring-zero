"use client";

import { use, useEffect } from "react";
import { useRouter } from "next/navigation";

import TeamForm from "../../_components/TeamForm";
import { teamApi } from "../../_lib/team-api";
import { teamToFormValues } from "../../_lib/team-form";
import DangerZone from "./_components/DangerZone";
import InviteUsers from "./_components/InviteUsers";
import LeaveTeam from "./_components/LeaveTeam";
import MembersList from "./_components/MembersList";
import MemberStatus from "./_components/MemberStatus";
import { useTeamSettings } from "./_lib/useTeamSettings";

export default function TeamSettingsPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = use(params);
  const router = useRouter();
  const { team, members, me, myRole, loading, error, reload } = useTeamSettings(teamId);

  const canManageMembers = myRole === "OWNER" || myRole === "ADMIN";
  const canModerate = me?.role === "ADMIN" || me?.role === "MODERATOR";
  const canManage = canManageMembers || canModerate;
  const canDelete = myRole === "OWNER" || canModerate;
  const isOwner = myRole === "OWNER";
  const isMember = Boolean(myRole);
  const canAccess = canManage || isMember;
  const canLeave = isMember && !isOwner && team?.Owner_id !== me?.id;

  // Redirect non-members / non-managers back to the team page.
  useEffect(() => {
    if (!loading && !error && !canAccess) {
      router.replace(`/team/${teamId}`);
    }
  }, [loading, error, canAccess, router, teamId]);

  if (loading) return <p className="p-8 text-muted-foreground">Loading...</p>;
  if (error) return <p className="p-8 text-destructive">{error}</p>;
  if (!team || !me || !canAccess) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 sm:p-8">
      <h1 className="text-2xl font-semibold">Team settings</h1>

      {canManage && (
        <TeamForm
          title="Edit team"
          submitLabel="Save changes"
          initialValues={teamToFormValues(team)}
          onSubmit={async (payload) => {
            await teamApi.update(teamId, payload);
            await reload();
          }}
          onUploadImage={async (file) => {
            const imageUrl = await teamApi.uploadTeamImage(team.id, file);
            await reload();
            return imageUrl;
          }}
          onDeleteImage={async () => {
            await teamApi.deleteAvatar(team.id);
            await reload();
          }}
        />
      )}

      {canManageMembers && myRole && (
        <>
          <InviteUsers teamId={teamId} memberIds={members.map((member) => member.User_id)} />

          <MembersList
            teamId={teamId}
            members={members}
            myId={me.id}
            myRole={myRole}
            onChanged={reload}
          />
        </>
      )}

      {isOwner && (
        <MemberStatus team={team} members={members} myId={me.id} onChanged={reload} />
      )}

      {canDelete && <DangerZone team={team} />}
      {canLeave && <LeaveTeam team={team} isAdmin={myRole === "ADMIN"} />}
    </div>
  );
}

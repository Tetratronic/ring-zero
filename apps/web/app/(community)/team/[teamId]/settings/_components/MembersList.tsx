"use client";

import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getFullName } from "@/lib/display-helpers";
import { teamApi } from "../../../_lib/team-api";
import type { TeamMember, TeamRole } from "../../../_lib/types";
import UserAvatar from "./UserAvatar";

type MembersListProps = {
  teamId: string;
  members: TeamMember[];
  myId: string;
  myRole: TeamRole;
  onChanged: () => void;
};

/** Owner can remove anyone except themself; admins can remove plain members. */
function canRemoveMember(myRole: TeamRole, myId: string, target: TeamMember): boolean {
  if (target.User_id === myId || target.role === "OWNER") return false;
  if (myRole === "OWNER") return true;
  return myRole === "ADMIN" && target.role === "USER";
}

export default function MembersList({
  teamId,
  members,
  myId,
  myRole,
  onChanged,
}: MembersListProps) {
  const [error, setError] = useState<string | null>(null);

  async function remove(member: TeamMember) {
    setError(null);
    try {
      await teamApi.removeMember(teamId, member.User_id);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the member.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Members ({members.length})</CardTitle>
      </CardHeader>

      <CardContent className="space-y-3">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {members.map((member) => {
          const fullName = getFullName(member.name, member.lastname, "Unknown user");
          return (
            <div key={member.id} className="flex items-center gap-3">
              <UserAvatar name={member.name || fullName} imageUrl={member.imageUrl} />
              <span className="flex-1 truncate text-sm font-medium">{fullName}</span>
              <Badge variant="outline" className="capitalize">
                {member.role.toLowerCase()}
              </Badge>
              {canRemoveMember(myRole, myId, member) && (
                <Button size="sm" variant="ghost" onClick={() => void remove(member)}>
                  Remove
                </Button>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

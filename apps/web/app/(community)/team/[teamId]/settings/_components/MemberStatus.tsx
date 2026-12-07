"use client";

import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getFullName } from "@/lib/display-helpers";
import { teamApi } from "../../../_lib/team-api";
import { TEAM_ROLES, type Team, type TeamMember, type TeamRole } from "../../../_lib/types";

type MemberStatusProps = {
  team: Team;
  members: TeamMember[];
  myId: string;
  onChanged: () => void;
};

/** Owner only: promote/demote members or transfer ownership. */
export default function MemberStatus({ team, members, myId, onChanged }: MemberStatusProps) {
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [pendingRoles, setPendingRoles] = useState<Record<string, TeamRole>>({});

  function chooseRole(userId: string, role: TeamRole) {
    setPendingRoles((prev) => ({ ...prev, [userId]: role }));
  }

  async function saveRole(userId: string) {
    const role = pendingRoles[userId];
    if (!role) return;

    setError(null);
    setSavingId(userId);
    try {
      await teamApi.changeStatus(team.id, userId, role);
      setPendingRoles((prev) => {
        const next = { ...prev };
        delete next[userId];
        return next;
      });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change status.");
    } finally {
      setSavingId(null);
    }
  }

  const otherMembers = members.filter((member) => member.User_id !== myId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Members status</CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {otherMembers.map((member) => {
          const currentRole = pendingRoles[member.User_id] ?? member.role;
          const isChanged = currentRole !== member.role;
          const isSaving = savingId === member.User_id;

          return (
            <div key={member.User_id} className="flex items-center justify-between gap-4">
              <span className="text-sm">
                {getFullName(member.name, member.lastname, member.User_id)}
              </span>

              <div className="flex gap-2">
                <Select
                  value={currentRole}
                  disabled={isSaving}
                  onValueChange={(value) => value && chooseRole(member.User_id, value as TeamRole)}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TEAM_ROLES.map((role) => (
                      <SelectItem key={role} value={role}>
                        {role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  variant="outline"
                  disabled={!isChanged || isSaving}
                  onClick={() => void saveRole(member.User_id)}
                >
                  {isSaving ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { teamApi } from "../../../_lib/team-api";
import type { Team } from "../../../_lib/types";

/** Non-owner member or admin: leave the team from settings. */
export default function LeaveTeam({
  team,
  isAdmin = false,
}: {
  team: Team;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLeave() {
    if (leaving) return;
    setLeaving(true);
    setError(null);
    try {
      await teamApi.leave(team.id);
      router.push("/team");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not leave the team.");
      setLeaving(false);
    }
  }

  return (
    <Card className="border-destructive/50">
      <CardHeader>
        <CardTitle className="text-destructive">Leave team</CardTitle>
        <CardDescription>
          {isAdmin
            ? `You will lose your admin access to ${team.name} and need a new invite or join request to return.`
            : `You will lose access to ${team.name} and need a new invite or join request to return.`}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="destructive" disabled={leaving} />}>
            <LogOut data-icon="inline-start" />
            {leaving ? "Leaving…" : "Leave team"}
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Leave {team.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to leave <strong>{team.name}</strong>? You will no longer be a{" "}
                {isAdmin ? "member or admin" : "member"} of this team.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={leaving}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={leaving}
                onClick={() => void handleLeave()}
              >
                {leaving ? "Leaving…" : "Leave team"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

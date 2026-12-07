"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatShortDate, getFullName } from "@/lib/display-helpers";
import { teamApi } from "../../_lib/team-api";
import type { TeamRequest } from "../../_lib/types";

/** Outgoing invitations sent by this team. Shown to team admins only. */
export default function TeamInvitations({ teamId }: { teamId: string }) {
  const [invitations, setInvitations] = useState<TeamRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    teamApi
      .getTeamInvitations(teamId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setInvitations(data.filter((item) => item.status === "PENDING"));
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || (err as Error)?.name === "AbortError") return;
        setError("Could not load requests.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [teamId]);

  async function cancel(inviteId: string) {
    setError("");
    try {
      await teamApi.cancelInvitation(teamId, inviteId);
      setInvitations((old) => old.filter((item) => item.id !== inviteId));
    } catch {
      setError("Could not cancel the invitation.");
    }
  }

  if (loading) return <p className="p-4 text-muted-foreground">Loading requests...</p>;

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-destructive">{error}</p>}

      {invitations.length === 0 && !error && (
        <p className="p-4 text-muted-foreground">No pending invitations.</p>
      )}

      {invitations.map((item) => {
        const displayName = getFullName(
          item.invitee?.profile?.name,
          item.invitee?.profile?.lastName,
          item.invitee?.username ?? item.inviteeId ?? "Unknown user",
        );

        return (
          <Card key={item.id} className="py-3">
            <CardContent className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-sm font-medium">
                  {displayName}
                  {item.invitee?.username && displayName !== item.invitee.username && (
                    <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                      @{item.invitee.username}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  Sent on {formatShortDate(item.createdAt)}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => void cancel(item.id)}>
                Cancel
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

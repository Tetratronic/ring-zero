"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/use-api-resource";

import { TEAM_ENDPOINTS, teamApi } from "@/app/(community)/team/_lib/team-api";
import type { UserInvitation } from "@/app/(community)/team/_lib/types";
import { useRealtime } from "@/components/realtime-provider";



const INVITATIONS_ROUTE = "/team/invitations";

function InviteCard({ invite, onDone }: { invite: UserInvitation; onDone: () => void }) {
  const [loading, setLoading] = useState(false);

  async function handleAction(action: "accept" | "reject") {
    setLoading(true);
    try {
      if (action === "accept") await teamApi.acceptInvitation(invite.id);
      else await teamApi.rejectInvitation(invite.id);
      onDone();
    } catch {
      // Error toast is already displayed by teamApi via Sonner.
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>@{invite.inviter.username} invited you</CardTitle>
        <CardDescription>
          Join team <b>{invite.team.name}</b> · expires{" "}
          {new Date(invite.expireDate).toLocaleDateString()}
        </CardDescription>
      </CardHeader>

      <CardFooter className="flex gap-2">
        <Button disabled={loading} onClick={() => void handleAction("accept")}>
          Accept
        </Button>
        <Button disabled={loading} variant="outline" onClick={() => void handleAction("reject")}>
          Reject
        </Button>
      </CardFooter>
    </Card>
  );
}

export default function InviteList() {
  const { socket } = useRealtime();
  const { data: invites, error, reload } = useApiResource<UserInvitation[]>(
    socket ? TEAM_ENDPOINTS.myInvitations : null,
  );

  useEffect(() => {
    const refresh = (href?: string) => {
      if (href === INVITATIONS_ROUTE) reload();
    };
    socket?.on("notifications.changed", refresh);
    return () => {
      socket?.off("notifications.changed", refresh);
    };
  }, [socket, reload]);

  if (error) {
    return (
      <Button variant="ghost" onClick={reload}>
        Retry loading invitations
      </Button>
    );
  }
  if (!invites) return null;
  if (invites.length === 0) return <p>No invitations</p>;

  return (
    <div className="flex flex-col gap-4">
      {invites.map((invite) => (
        <InviteCard key={invite.id} invite={invite} onDone={reload} />
      ))}
    </div>
  );
}

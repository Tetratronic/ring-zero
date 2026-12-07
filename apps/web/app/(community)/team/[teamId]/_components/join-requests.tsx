"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatShortDate, getFullName } from "@/lib/display-helpers";
import { teamApi } from "../../_lib/team-api";
import type { TeamRequest } from "../../_lib/types";

/** Incoming join requests. Shown to team admins only when the team is open. */
export default function JoinRequests({ teamId }: { teamId: string }) {
  const [requests, setRequests] = useState<TeamRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    teamApi
      .getJoinRequests(teamId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setRequests(data.filter((item) => item.status === "PENDING"));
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

  async function answer(requestId: string, accept: boolean) {
    setError("");
    try {
      await teamApi.answerJoinRequest(teamId, requestId, accept);
      setRequests((old) => old.filter((item) => item.id !== requestId));
    } catch {
      setError("Could not update the request.");
    }
  }

  if (loading) return <p className="p-4 text-muted-foreground">Loading requests...</p>;

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-destructive">{error}</p>}

      {requests.length === 0 && !error && (
        <p className="p-4 text-muted-foreground">No pending requests.</p>
      )}

      {requests.map((item) => {
        const displayName = getFullName(
          item.sender?.profile?.name,
          item.sender?.profile?.lastName,
          item.sender?.username ?? item.senderId ?? "Unknown user",
        );

        return (
          <Card key={item.id} className="py-3">
            <CardContent className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-sm font-medium">
                  {displayName}
                  {item.sender?.username && displayName !== item.sender.username && (
                    <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                      @{item.sender.username}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  Sent on {formatShortDate(item.createdAt)}
                </p>
              </div>

              <Button size="sm" onClick={() => void answer(item.id, true)}>
                Accept
              </Button>
              <Button size="sm" variant="outline" onClick={() => void answer(item.id, false)}>
                Reject
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

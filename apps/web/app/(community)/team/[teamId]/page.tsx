"use client";

import { use, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { apiFetch } from "@/lib/api-client"
import TeamProfile from "./TeamProfile"
import type { Team, TeamMember } from "../_lib/types"
import { safeDecodeParam } from "@/lib/display-helpers";



import { TEAM_ENDPOINTS, teamApi } from "../_lib/team-api";


type LoadState =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; message: string }
  | { status: "ready"; team: Team; members: TeamMember[] };

export default function TeamDetailPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = use(params);
  const id = safeDecodeParam(teamId);
  const router = useRouter();
  const [state, setState] = useState<{ id: string; value: LoadState } | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadTeam() {
      try {
        const res = await apiFetch(TEAM_ENDPOINTS.byIdOrSlug(id), {
          signal: controller.signal,
        });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        if (res.status === 404) {
          if (!controller.signal.aborted) setState({ id, value: { status: "not-found" } });
          return;
        }
        if (!res.ok) throw new Error(`Failed to load team (${res.status})`);

        const data = (await res.json()) as Team | Team[];
        const team = Array.isArray(data) ? data[0] : data;
        if (!team) {
          if (!controller.signal.aborted) setState({ id, value: { status: "not-found" } });
          return;
        }

        const members = await teamApi
          .getMembers(team.id, controller.signal)
          .catch(() => [] as TeamMember[]);

        if (!controller.signal.aborted) {
          setState({ id, value: { status: "ready", team, members } });
        }
      } catch (err) {
        if (controller.signal.aborted || (err as Error)?.name === "AbortError") return;
        setState({
          id,
          value: {
            status: "error",
            message: err instanceof Error ? err.message : "Could not load team.",
          },
        });
      }
    }

    void loadTeam();
    return () => controller.abort();
  }, [id, router]);

  const current = state?.id === id ? state.value : { status: "loading" as const };

  if (current.status === "loading") {
    return <p className="p-10 text-muted-foreground">Loading...</p>;
  }
  if (current.status === "not-found") {
    return <p className="p-10 text-muted-foreground">Team not found.</p>;
  }
  if (current.status === "error") {
    return <p className="p-10 text-destructive">{current.message}</p>;
  }


  return <TeamProfile team={current.team} members={current.members}  />
}

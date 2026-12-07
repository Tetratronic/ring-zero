"use client";

import { useCallback, useEffect, useState } from 'react'




import { useCurrentUser } from "@/hooks/use-current-user";
import { teamApi } from "../../../_lib/team-api";
import type { Team, TeamMember, TeamRole } from "../../../_lib/types";

type SettingsState = {
  team: Team | null;
  members: TeamMember[];
  error: string | null;
};

/** Loads the team and its members for the settings page, using the shared current-user session. */
export function useTeamSettings(teamId: string) {
  const { user: me } = useCurrentUser();
  const [reloadCount, setReloadCount] = useState(0);
  const [loaded, setLoaded] = useState<{ teamId: string; state: SettingsState } | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      teamApi.getTeam(teamId, controller.signal),
      teamApi.getMembers(teamId, controller.signal),
    ])
      .then(([team, members]) => {
        if (!controller.signal.aborted) {
          setLoaded({ teamId, state: { team, members, error: null } });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || (err as Error)?.name === "AbortError") return;
        setLoaded({
          teamId,
          state: {
            team: null,
            members: [],
            error: err instanceof Error ? err.message : "Could not load the team.",
          },
        });
      });

    return () => controller.abort();
  }, [teamId, reloadCount]);

  const reload = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  const current = loaded?.teamId === teamId ? loaded.state : null;
  const team = current?.team ?? null;
  const members = current?.members ?? [];
  const error = current?.error ?? null;
  const myRole: TeamRole | undefined = members.find((member) => member.User_id === me?.id)?.role;

  return {
    team,
    members,
    me,
    myRole,
    loading: !current || !me,
    error,
    reload,
  };
}

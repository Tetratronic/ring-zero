import type { Team, TeamMember, ViewerRole } from "./types";

/**
 * Determines the current user's role in a team:
 * - "admin"   -> team owner or team admin
 * - "member"  -> regular team member
 * - "visitor" -> not a member of the team
 */
export function getTeamRole(
  user: { id: string },
  team: Team,
  members: TeamMember[],
): ViewerRole {
  if (team.Owner_id === user.id) return "admin";

  const membership = members.find((member) => member.User_id === user.id);
  if (!membership) return "visitor";
  if (membership.role === "OWNER" || membership.role === "ADMIN") return "admin";
  return "member";
}

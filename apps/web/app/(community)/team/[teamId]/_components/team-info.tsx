import { ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatShortDate, getSafeHttpUrl } from "@/lib/display-helpers";
import { TEAM_LINK_FIELDS } from "../../_lib/team-form";
import type { Team } from "../../_lib/types";

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="font-medium">{label}</span>
      <span className="text-muted-foreground">{value}</span>
    </div>
  );
}

/** Team details card: bio, achievement, member count, status, creation date, requirements, and links. */
export default function TeamInfo({
  team,
  memberCount,
}: {
  team: Team;
  memberCount: number;
}) {
  const filledLinks = TEAM_LINK_FIELDS.flatMap(({ name, label }) => {
    const value = team[name];
    return value ? [{ label, value }] : [];
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>About</CardTitle>
      </CardHeader>

      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">{team.bio}</p>

        <Separator />

        <InfoRow label="Achievement" value={team.ranking ?? "-"} />
        <InfoRow label="Members" value={String(memberCount)} />
        <InfoRow
          label="Status"
          value={
            <Badge variant={team.status ? "default" : "secondary"}>
              {team.status ? "Open" : "Closed"}
            </Badge>
          }
        />
        <InfoRow label="Created" value={formatShortDate(team.created)} />

        {team.requirement && (
          <>
            <Separator />
            <div>
              <p className="font-medium">Requirement to join</p>
              <p className="text-muted-foreground">{team.requirement}</p>
            </div>
          </>
        )}

        {filledLinks.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              {filledLinks.map(({ label, value }) => {
                const href = getSafeHttpUrl(value);
                return href ? (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 hover:underline"
                  >
                    <ExternalLink className="h-4 w-4" />
                    {label}
                  </a>
                ) : (
                  <p key={label}>
                    {label}: {value}
                  </p>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

import { Globe } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getAvatarUrl, getCountryFlagUrl, getShortInitials } from "@/lib/display-helpers";
import type { Team } from "../../_lib/types";

/** Top team card: avatar, name, tagline, country flag, and specialization badges. */
export default function TeamHeader({ team }: { team: Team }) {
  const avatarSrc = getAvatarUrl(team.imageUrl);

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-4">
          <Avatar className="h-14 w-14">
            {avatarSrc && <AvatarImage src={avatarSrc} alt={team.name} />}
            <AvatarFallback>{getShortInitials(team.name)}</AvatarFallback>
          </Avatar>

          <div className="flex-1">
            <h1 className="text-xl font-semibold">{team.name}</h1>
            {team.tagline && <p className="text-sm text-muted-foreground">{team.tagline}</p>}
          </div>

          {team.country ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={getCountryFlagUrl(team.country)}
              alt={`${team.country} flag`}
              width={33}
              height={20}
              className="rounded border"
            />
          ) : (
            <Globe className="h-6 w-6 text-muted-foreground" />
          )}
        </div>

        {team.category.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {team.category.map((item) => (
              <Badge key={item} variant="secondary">
                {item}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
